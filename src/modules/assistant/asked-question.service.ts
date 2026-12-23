import type { Logger } from '../../config/logger.js';
import { AskedQuestionModel, type AskedQuestionDocument } from './asked-question.model.js';
import { redactPersonalData } from './redact.js';

const MAX_TOPIC_LENGTH = 60;
const MAX_TOPICS = 1000;
export const MAX_LISTED_TOPICS = 100;

/** A short, comparable topic, or null when nothing useful is left. */
export function toTopic(text: string | null): string | null {
  if (!text) return null;
  const topic = redactPersonalData(text)
    .replace(/\[(?:email|number)\]/g, ' ')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TOPIC_LENGTH)
    .trim();
  return topic.length >= 2 ? topic : null;
}

/** Counts a topic. A failure is only logged, so that the customer still gets the answer. */
export async function noteUnmetRequest(text: string | null, logger: Logger): Promise<void> {
  const topic = toTopic(text);
  if (!topic) return;
  try {
    const known = await AskedQuestionModel.exists({ topic });
    // A full list takes only topics it knows, so it cannot grow without end.
    if (!known && (await AskedQuestionModel.estimatedDocumentCount()) >= MAX_TOPICS) return;
    await AskedQuestionModel.updateOne(
      { topic },
      { $inc: { count: 1 }, $set: { lastAskedAt: new Date() } },
      { upsert: true },
    );
  } catch (error) {
    logger.error({ err: error }, 'Could not note an unmet request');
  }
}

export function listAskedQuestions(): Promise<AskedQuestionDocument[]> {
  return AskedQuestionModel.find().sort({ count: -1, lastAskedAt: -1 }).limit(MAX_LISTED_TOPICS);
}

export const toAskedQuestion = (question: AskedQuestionDocument) => ({
  id: question.id,
  topic: question.topic,
  count: question.count,
  lastAskedAt: question.lastAskedAt.toISOString(),
});
