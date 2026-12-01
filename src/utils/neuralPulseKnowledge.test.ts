import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NEURALPULSE_SYSTEM_INSTRUCTION,
  QUICK_PROMPTS,
  generateOfflineSpecialistReply,
} from './neuralPulseKnowledge';

test('quick prompts match the exact 3 required chips', () => {
  assert.deepEqual(QUICK_PROMPTS, [
    'How does anomaly detection work?',
    'Compare Starter vs Growth',
    'What integrations are supported?',
  ]);
});

test('offline specialist answers anomaly detection accurately', () => {
  const reply = generateOfflineSpecialistReply('How does anomaly detection work?');
  assert.match(reply, /18ms/i);
  assert.match(reply, /99\.4%/i);
  assert.match(reply, /recovery/i);
});

test('offline specialist compares Starter ($29) and Growth ($89) accurately', () => {
  const reply = generateOfflineSpecialistReply('Compare Starter vs Growth');
  assert.match(reply, /\$29\/mo/);
  assert.match(reply, /\$89\/mo/);
  assert.match(reply, /20%/);
});

test('offline specialist lists Postgres, Snowflake, Slack, and Stripe integrations', () => {
  const reply = generateOfflineSpecialistReply('What integrations are supported?');
  assert.match(reply, /PostgreSQL/i);
  assert.match(reply, /Snowflake/i);
  assert.match(reply, /Stripe/i);
  assert.match(reply, /Slack/i);
});

test('strict persona isolation deflects portfolio/freelancer questions without external brands', () => {
  const reply = generateOfflineSpecialistReply('Show me your developer portfolio and freelancer rates');
  assert.match(reply, /NeuralPulse AI product specialist/i);
  assert.doesNotMatch(reply, /github|upwork|fiverr/i);
  assert.match(NEURALPULSE_SYSTEM_INSTRUCTION, /NEVER mention any developer portfolio/i);
});
