const natural = require('natural');
const nlp = require('compromise');
const knowledge = require('./data/cyberKnowledge.json');
const Faq = require('../models/Faq');
const Customer = require('../models/Customer');

const tokenizer = new natural.WordTokenizer();
const stemmer = natural.PorterStemmer;

const sessionMemory = {};

const preprocess = (text) => {

  const doc = nlp(text);

  const normalized = doc
    .normalize()
    .out('text')
    .toLowerCase()
    .trim();

  const tokens =
    tokenizer.tokenize(normalized) || [];

  const stems = tokens.map((t) =>
    stemmer.stem(t)
  );

  return {
    normalized,
    tokens,
    stems,
  };
};

const analyzeSentiment = (text) => {

  const analyzer =
    new natural.SentimentAnalyzer(
      'English',
      stemmer,
      'afinn'
    );

  const tokens =
    tokenizer.tokenize(
      text.toLowerCase()
    ) || [];

  if (!tokens.length) {
    return 'neutral';
  }

  const score =
    analyzer.getSentiment(tokens);

  if (score > 0.1) {
    return 'positive';
  }

  if (score < -0.1) {
    return 'negative';
  }

  return 'neutral';
};

const processMessage = async (
  text,
  context = {}
) => {

 const currentQuestion =
  text.split('\n').pop().replace(/^user:\s*/i, '');

const { normalized } =
  preprocess(currentQuestion);

  console.log(
    'USER QUESTION:',
    normalized
  );

  console.log(
    'CUSTOMER ID:',
    context.customerId
  );
  const sentiment = analyzeSentiment(text);
 // =========================
// GUEST USER
// =========================

const isGuest =
  context.guest === true;

  const sessionId =
    context.sessionId || 'default';

  if (
    !sessionMemory[sessionId]
  ) {

    sessionMemory[sessionId] = {};
  }

  // =========================
  // STORE USER NAME
  // =========================

  const nameMatch =
    normalized.match(
      /^my name is\s+([a-zA-Z]+)/i
    );

  if (nameMatch) {

    sessionMemory[
      sessionId
    ].name = nameMatch[1];

    return {
      reply:
        `Nice to meet you, ${nameMatch[1]}!`,

      intent:
        'memory.store_name',

      confidence: 0.99,

      sentiment,

      source: 'memory',
    };
  }

  // =========================
  // GET USER NAME
  // =========================

  if (
    normalized.includes(
      'what is my name'
    ) ||
    normalized.includes(
      "what's my name"
    )
  ) {

    const savedName =
      sessionMemory[
        sessionId
      ].name;

    return {
      reply: savedName
        ? `Your name is ${savedName}.`
        : "I don't know your name yet.",

      intent:
        'memory.get_name',

      confidence: 0.99,

      sentiment,

      source: 'memory',
    };
  }

  // =========================
  // FAQ MATCHING FIRST
  // =========================

  const faqs =
    await Faq.find().lean();

  if (faqs.length) {

    let bestFaq = null;
    let bestScore = 0;

    for (const faq of faqs) {

      let score = 0;

      const faqQuestion =
        faq.question
          .toLowerCase()
          .trim();

      // EXACT QUESTION

      if (
        normalized === faqQuestion
      ) {

        score += 100;
      }

      // KEYWORDS

      (
        faq.keywords || []
      ).forEach((keyword) => {

        const cleanKeyword =
          keyword
            .toLowerCase()
            .trim();

        if (
          normalized.includes(
            cleanKeyword
          )
        ) {

          score += 40;
        }
      });

      // WORD MATCH

      const userWords =
        normalized.split(/\s+/);

      const faqWords =
        faqQuestion.split(/\s+/);

      userWords.forEach((word) => {

        if (
          word.length > 4 &&
          faqWords.includes(word)
        ) {

          score += 2;
        }
      });

      if (score > bestScore) {

        console.log(
          'FAQ:',
          faq.question,
          'SCORE:',
          score
        );

        bestScore = score;
        bestFaq = faq;
      }
    }

    if (
      bestFaq &&
      bestScore >= 60
    ) {

      return {
        reply:
          bestFaq.answer,

        intent:
          bestFaq.category ||
          'faq',

        confidence: 0.95,

        sentiment,

        source: 'faq',
      };
    }
  }
// =========================
// GUEST RESTRICTIONS
// =========================

if (isGuest) {

  if (

    normalized.includes("my plan") ||

    normalized.includes("current plan") ||

    normalized.includes("subscription") ||

    normalized.includes("storage") ||

    normalized.includes("gb used") ||

    normalized.includes("sessions") ||

    normalized.includes("logs") ||

    normalized.includes("api")

  ) {

    return {

      reply:
        "Please sign in to view your subscription details and customer information.",

      intent: "guest.restricted",

      confidence: 0.99,

      sentiment,

      source: "guest",

    };

  }

}
  // =========================
  // CUSTOMER DATA
  // =========================

  console.log("CONTEXT:", context);

console.log(
  "CUSTOMER ID RECEIVED:",
  context.customerId
);

const customer =
  await Customer.findOne({
    customerId:
      String(
        context.customerId
      ).trim(),
  });

console.log(
  "FOUND CUSTOMER:",
  customer
);

  console.log(
    'CUSTOMER:',
    customer
  );

  // =========================
  // CUSTOMER PLAN
  // =========================

  if (
    normalized.includes('my plan') ||
    normalized.includes('current plan') ||
    normalized.includes('subscription')
  ) {

    if (customer) {

      return {

        reply:
          `Your current plan is ${customer.plan}.`,

        intent:
          'customer.plan',

        confidence: 0.99,

        sentiment,

        source:
          'customer',
      };
    }

    return {

      reply:
        'You are not subscribed to any SHIELD AI plan.',

      intent:
        'customer.no_plan',

      confidence: 0.99,

      sentiment,

      source:
        'customer',
    };
  }

  // =========================
  // STORAGE
  // =========================

  if (
    normalized.includes('storage') ||
    normalized.includes('gb used')
  ) {

    if (!customer) {

      return {
        reply:
          'You are not subscribed to any SHIELD AI plan.',

        intent:
          'customer.no_plan',

        confidence: 0.99,

        sentiment,

        source:
          'customer',
      };
    }

    return {

      reply:
        `You have used ${customer.storageUsedGB} GB out of ${customer.totalStorageGB} GB.`,

      intent:
        'customer.storage',

      confidence: 0.99,

      sentiment,

      source:
        'customer',
    };
  }

  // =========================
  // SESSIONS
  // =========================

  if (
    normalized.includes('sessions')
  ) {

    if (!customer) {

      return {
        reply:
          'You are not subscribed to any SHIELD AI plan.',

        intent:
          'customer.no_plan',

        confidence: 0.99,

        sentiment,

        source:
          'customer',
      };
    }

    return {

      reply:
        `You have completed ${customer.sessionsCompleted} sessions.`,

      intent:
        'customer.sessions',

      confidence: 0.99,

      sentiment,

      source:
        'customer',
    };
  }

  // =========================
  // LOGS
  // =========================

  if (
    normalized.includes('logs')
  ) {

    if (!customer) {

      return {
        reply:
          'You are not subscribed to any SHIELD AI plan.',

        intent:
          'customer.no_plan',

        confidence: 0.99,

        sentiment,

        source:
          'customer',
      };
    }

    return {

      reply:
        `You have uploaded ${customer.logsUploaded} logs.`,

      intent:
        'customer.logs',

      confidence: 0.99,

      sentiment,

      source:
        'customer',
    };
  }

  // =========================
  // API REQUESTS
  // =========================

  if (
    normalized.includes('api')
  ) {

    if (!customer) {

      return {
        reply:
          'You are not subscribed to any SHIELD AI plan.',

        intent:
          'customer.no_plan',

        confidence: 0.99,

        sentiment,

        source:
          'customer',
      };
    }

    return {

      reply:
        `You have ${customer.apiRequestsRemaining} API requests remaining.`,

      intent:
        'customer.api',

      confidence: 0.99,

      sentiment,

      source:
        'customer',
    };
  }

  // =========================
  // FALLBACK
  // =========================

  return {

    reply:
      "I couldn't find an exact answer. Try asking another cybersecurity question.",

    intent:
      'unknown',

    confidence:
      0.3,

    sentiment,

    source:
      'fallback',
  };
};

const retrainFromFaqs =
  async () => {

    return true;
  };

const ensureNlp =
  async () => {

    return true;
  };

module.exports = {
  processMessage,
  preprocess,
  analyzeSentiment,
  retrainFromFaqs,
  ensureNlp,
};