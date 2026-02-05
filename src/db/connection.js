import mongoose from 'mongoose';
import { NewsItem, AgentTask, FeedbackMetrics } from '../models/schemas.js';

let db = null;

export const connectDB = async (mongoUri) => {
  try {
    if (db) {
      return db;
    }

    if (!mongoUri) {
      console.warn('⚠️  MongoDB URI not provided - running in offline mode');
      return null;
    }

    // Add timeout for connection attempt
    const connectionPromise = mongoose.connect(mongoUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      maxPoolSize: 10,
      socketTimeoutMS: 5000,
      connectTimeoutMS: 10000,
      serverSelectionTimeoutMS: 5000,
    });

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Connection timeout')), 8000)
    );

    db = await Promise.race([connectionPromise, timeoutPromise]);

    console.log('✓ MongoDB Atlas connected successfully');
    return db;
  } catch (error) {
    console.warn('⚠️  MongoDB connection failed:', error.message);
    console.warn('   Running in offline mode - database operations will be unavailable');
    return null;
  }
};

export const disconnectDB = async () => {
  if (db) {
    await mongoose.disconnect();
    db = null;
    console.log('✓ MongoDB disconnected');
  }
};

export const getDB = () => {
  if (!db) {
    throw new Error('Database not connected. Call connectDB first.');
  }
  return db;
};

// News Item Operations
export const createNewsItem = async (newsData) => {
  try {
    const newsItem = new NewsItem({
      ...newsData,
      processingLog: [{
        stage: 'created',
        status: 'initial',
        timestamp: new Date()
      }]
    });
    await newsItem.save();
    return newsItem;
  } catch (error) {
    console.error('Error creating news item:', error);
    throw error;
  }
};

export const getNewsItem = async (id) => {
  return NewsItem.findById(id);
};

export const updateNewsItem = async (id, updates) => {
  return NewsItem.findByIdAndUpdate(id, updates, { new: true });
};

export const getNewsByStatus = async (status) => {
  return NewsItem.find({ status }).sort({ createdAt: -1 });
};

export const logNewsProcessing = async (newsItemId, stage, agent, status, details) => {
  return NewsItem.findByIdAndUpdate(
    newsItemId,
    {
      $push: {
        processingLog: {
          stage,
          agent,
          status,
          timestamp: new Date(),
          details
        }
      },
      $set: { updatedAt: new Date() }
    },
    { new: true }
  );
};

// Agent Task Operations
export const createAgentTask = async (taskData) => {
  const task = new AgentTask({
    ...taskData,
    taskId: `${taskData.agentId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  });
  await task.save();
  return task;
};

export const getAgentTask = async (taskId) => {
  return AgentTask.findOne({ taskId });
};

export const updateAgentTask = async (taskId, updates) => {
  return AgentTask.findOneAndUpdate({ taskId }, updates, { new: true });
};

export const getAgentTasksByStatus = async (status) => {
  return AgentTask.find({ status }).sort({ createdAt: 1 });
};

export const getAgentTasksByAgent = async (agentId) => {
  return AgentTask.find({ agentId }).sort({ createdAt: -1 });
};

// Feedback Metrics Operations
export const createFeedbackMetrics = async (metricsData) => {
  const metrics = new FeedbackMetrics(metricsData);
  await metrics.save();
  return metrics;
};

export const getFeedbackMetrics = async (newsItemId) => {
  return FeedbackMetrics.findOne({ newsItemId });
};

export const updateFeedbackMetrics = async (newsItemId, updates) => {
  return FeedbackMetrics.findOneAndUpdate({ newsItemId }, updates, { new: true });
};

export const getMetricsAggregation = async (filters = {}) => {
  return FeedbackMetrics.aggregate([
    { $match: filters },
    {
      $group: {
        _id: null,
        avgRewardScore: { $avg: '$rewardScore' },
        avgToneAccuracy: { $avg: '$toneAccuracy' },
        avgEngagementPrediction: { $avg: '$engagementPrediction' },
        avgCorrectionPercentage: { $avg: '$correctionMetrics.correctionPercentage' },
        avgLatency: { $avg: '$latency.totalLatency' },
        totalItems: { $sum: 1 }
      }
    }
  ]);
};
