const functions = require('firebase-functions');
const admin = require('firebase-admin');
admin.initializeApp();

const db = admin.firestore();

// Process JSON file upload and add questions to Firestore
exports.processJSONUpload = functions.storage.object().onFinalize(async (object) => {
    const filePath = object.name;
    const contentType = object.contentType;

    // Check if it's a JSON file
    if (!contentType || !contentType.startsWith('application/json')) {
        console.log('File is not JSON. Skipping processing.');
        return null;
    }

    // Check if file is in the uploads folder
    if (!filePath.startsWith('uploads/')) {
        console.log('File is not in uploads folder. Skipping processing.');
        return null;
    }

    try {
        // Get the file from storage
        const bucket = admin.storage().bucket();
        const file = bucket.file(filePath);
        
        // Download and parse the JSON file
        const [fileContent] = await file.download();
        const questions = JSON.parse(fileContent.toString());

        if (!Array.isArray(questions)) {
            throw new Error('JSON must be an array of questions');
        }

        // Get metadata from file name or additional metadata
        const fileName = filePath.split('/').pop();
        const subject = object.metadata?.subject || 'general';
        const chapter = object.metadata?.chapter || 'general';

        let processedCount = 0;
        let errorCount = 0;

        // Process each question
        for (const question of questions) {
            try {
                // Validate required fields
                if (!question.q || !question.opts || !Array.isArray(question.opts) || question.ans === undefined) {
                    console.warn('Invalid question format:', question);
                    errorCount++;
                    continue;
                }

                // Add question to Firestore
                await db.collection('questions').add({
                    q: question.q,
                    opts: question.opts,
                    ans: question.ans,
                    rationale: question.rationale || '',
                    subject: subject,
                    chapter: chapter,
                    random: Math.random(), // For random queries
                    uploadedAt: admin.firestore.FieldValue.serverTimestamp(),
                    sourceFile: fileName
                });

                processedCount++;
            } catch (error) {
                console.error('Error processing question:', error);
                errorCount++;
            }
        }

        // Log processing results
        console.log(`Processed ${processedCount} questions successfully. ${errorCount} errors.`);

        // Delete the processed file
        await file.delete();

        // Create a processing log
        await db.collection('processingLogs').add({
            fileName: fileName,
            processedCount: processedCount,
            errorCount: errorCount,
            processedAt: admin.firestore.FieldValue.serverTimestamp(),
            status: errorCount === 0 ? 'success' : 'partial'
        });

        return {
            processedCount,
            errorCount,
            status: 'completed'
        };

    } catch (error) {
        console.error('Error processing JSON file:', error);
        
        // Log the error
        await db.collection('processingLogs').add({
            fileName: filePath,
            error: error.message,
            processedAt: admin.firestore.FieldValue.serverTimestamp(),
            status: 'error'
        });

        return null;
    }
});

// Automatic user approval for specific domains (optional)
exports.autoApproveUsers = functions.auth.user().onCreate(async (user) => {
    const email = user.email;
    
    // Auto-approve users from specific domains
    const autoApproveDomains = ['company.com', 'organization.org'];
    
    if (email) {
        const domain = email.split('@')[1];
        
        if (autoApproveDomains.includes(domain)) {
            await db.collection('users').doc(user.uid).update({
                status: 'approved',
                approvedAt: admin.firestore.FieldValue.serverTimestamp()
            });
            console.log(`Auto-approved user: ${email}`);
        }
    }
});

// Calculate user statistics
exports.calculateUserStats = functions.firestore
    .document('results/{resultId}')
    .onCreate(async (snapshot, context) => {
        const result = snapshot.data();
        const userId = result.userId;

        try {
            // Get all results for this user
            const resultsSnapshot = await db.collection('results')
                .where('userId', '==', userId)
                .get();

            let totalScore = 0;
            let totalQuestions = 0;
            let totalCorrect = 0;
            let totalExams = resultsSnapshot.size;

            resultsSnapshot.forEach(doc => {
                const resultData = doc.data();
                totalScore += resultData.score;
                totalQuestions += resultData.totalQuestions;
                totalCorrect += resultData.correctAnswers;
            });

            const averageScore = totalExams > 0 ? totalScore / totalExams : 0;
            const accuracy = totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0;

            // Update user statistics
            await db.collection('userStats').doc(userId).set({
                totalExams: totalExams,
                averageScore: averageScore,
                totalCorrect: totalCorrect,
                totalQuestions: totalQuestions,
                accuracy: accuracy,
                lastUpdated: admin.firestore.FieldValue.serverTimestamp()
            }, { merge: true });

            console.log(`Updated stats for user: ${userId}`);

        } catch (error) {
            console.error('Error calculating user stats:', error);
        }
    });

// Clean up old results (keep only last 50 results per user)
exports.cleanupOldResults = functions.pubsub.schedule('every 24 hours').onRun(async (context) => {
    try {
        const usersSnapshot = await db.collection('users').get();
        
        for (const userDoc of usersSnapshot.docs) {
            const userId = userDoc.id;
            
            const resultsSnapshot = await db.collection('results')
                .where('userId', '==', userId)
                .orderBy('submittedAt', 'desc')
                .get();

            if (resultsSnapshot.size > 50) {
                const toDelete = resultsSnapshot.docs.slice(50);
                
                for (const doc of toDelete) {
                    await doc.ref.delete();
                }
                
                console.log(`Deleted ${toDelete.length} old results for user: ${userId}`);
            }
        }

        return null;
    } catch (error) {
        console.error('Error cleaning up old results:', error);
        return null;
    }
});

// Export results to JSON (HTTP trigger)
exports.exportResults = functions.https.onCall(async (data, context) => {
    // Check authentication
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Authentication required');
    }

    const userId = context.auth.uid;
    const { startDate, endDate } = data;

    try {
        let query = db.collection('results').where('userId', '==', userId);
        
        if (startDate && endDate) {
            query = query.where('submittedAt', '>=', new Date(startDate))
                        .where('submittedAt', '<=', new Date(endDate));
        }

        const snapshot = await query.orderBy('submittedAt', 'desc').get();
        
        const results = [];
        snapshot.forEach(doc => {
            const result = doc.data();
            results.push({
                id: doc.id,
                examType: result.examConfig?.type,
                score: result.score,
                totalQuestions: result.totalQuestions,
                correctAnswers: result.correctAnswers,
                wrongAnswers: result.wrongAnswers,
                timeTaken: result.timeTaken,
                submittedAt: result.submittedAt?.toDate()
            });
        });

        return {
            success: true,
            data: results,
            count: results.length
        };

    } catch (error) {
        console.error('Error exporting results:', error);
        throw new functions.https.HttpsError('internal', 'Error exporting results');
    }
}); 
