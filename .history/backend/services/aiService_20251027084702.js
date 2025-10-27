import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import natural from 'natural';
import compromise from 'compromise';

// Initialize AI clients
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// NLP utilities
const tokenizer = new natural.WordTokenizer();
const TfIdf = natural.TfIdf;

/**
 * AI Service for generating intelligent insights and content
 */
class AIService {
  constructor() {
    this.defaultModel = process.env.AI_MODEL || 'gpt-4-turbo-preview';
    this.maxTokens = 2000;
  }

  /**
   * Generate study questions from PDF content
   */
  async generateQuestions(text, difficulty = 'medium', count = 5) {
    try {
      const prompt = `Based on the following educational content, generate ${count} ${difficulty} difficulty questions that test comprehension and critical thinking.

Content:
${text.substring(0, 3000)}

Generate questions in the following JSON format:
{
  "questions": [
    {
      "question": "question text",
      "type": "multiple-choice|short-answer|true-false",
      "options": ["A", "B", "C", "D"], // only for multiple-choice
      "correctAnswer": "answer",
      "explanation": "why this is the answer",
      "difficulty": "${difficulty}",
      "topic": "main topic covered"
    }
  ]
}`;

      const response = await openai.chat.completions.create({
        model: this.defaultModel,
        messages: [
          { role: 'system', content: 'You are an educational assistant that creates high-quality study questions.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        max_tokens: this.maxTokens,
        response_format: { type: 'json_object' }
      });

      const result = JSON.parse(response.choices[0].message.content);
      return result.questions;
    } catch (error) {
      console.error('Error generating questions:', error);
      throw new Error('Failed to generate questions');
    }
  }

  /**
   * Generate comprehensive summary of content
   */
  async generateSummary(text, summaryType = 'detailed') {
    try {
      const summaryPrompts = {
        brief: 'Provide a brief 2-3 sentence summary',
        detailed: 'Provide a comprehensive summary with key points and main ideas',
        bullet: 'Provide a bullet-point summary of the main concepts',
        executive: 'Provide an executive summary suitable for quick review'
      };

      const prompt = `${summaryPrompts[summaryType] || summaryPrompts.detailed}:

Content:
${text.substring(0, 4000)}

Format your response as JSON:
{
  "summary": "summary text",
  "keyPoints": ["point 1", "point 2", ...],
  "mainTopics": ["topic 1", "topic 2", ...],
  "readingLevel": "beginner|intermediate|advanced",
  "estimatedReadTime": "X minutes"
}`;

      const response = await openai.chat.completions.create({
        model: this.defaultModel,
        messages: [
          { role: 'system', content: 'You are an expert at summarizing educational content.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.5,
        max_tokens: 1500,
        response_format: { type: 'json_object' }
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      console.error('Error generating summary:', error);
      throw new Error('Failed to generate summary');
    }
  }

  /**
   * Create concept map from content
   */
  async generateConceptMap(text) {
    try {
      const prompt = `Analyze the following educational content and create a concept map showing relationships between key concepts.

Content:
${text.substring(0, 3000)}

Return a JSON structure representing the concept map:
{
  "nodes": [
    {
      "id": "unique_id",
      "label": "concept name",
      "type": "main|sub|detail",
      "description": "brief description"
    }
  ],
  "edges": [
    {
      "from": "node_id",
      "to": "node_id",
      "relationship": "causes|requires|leads-to|part-of|example-of"
    }
  ],
  "mainConcept": "central topic"
}`;

      const response = await openai.chat.completions.create({
        model: this.defaultModel,
        messages: [
          { role: 'system', content: 'You are an expert at creating educational concept maps.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.6,
        max_tokens: 2000,
        response_format: { type: 'json_object' }
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      console.error('Error generating concept map:', error);
      throw new Error('Failed to generate concept map');
    }
  }

  /**
   * Analyze content difficulty and complexity
   */
  async analyzeDifficulty(text) {
    try {
      // Use compromise for basic NLP analysis
      const doc = compromise(text);
      const sentences = doc.sentences().out('array');
      const words = tokenizer.tokenize(text);

      // Calculate basic metrics
      const avgWordLength = words.reduce((sum, word) => sum + word.length, 0) / words.length;
      const avgSentenceLength = words.length / sentences.length;

      // Use AI for deeper analysis
      const prompt = `Analyze the difficulty and complexity of this educational content:

${text.substring(0, 2000)}

Return analysis as JSON:
{
  "difficultyLevel": "elementary|middle-school|high-school|undergraduate|graduate",
  "readabilityScore": 0-100,
  "vocabularyLevel": "basic|intermediate|advanced|expert",
  "conceptDensity": "low|medium|high",
  "prerequisites": ["prerequisite 1", "prerequisite 2"],
  "targetAudience": "description",
  "estimatedStudyTime": "X hours",
  "complexityFactors": {
    "technicalTerms": number,
    "abstractConcepts": number,
    "mathematicalContent": "none|basic|moderate|heavy"
  }
}`;

      const response = await openai.chat.completions.create({
        model: this.defaultModel,
        messages: [
          { role: 'system', content: 'You are an educational content analyzer.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        max_tokens: 1000,
        response_format: { type: 'json_object' }
      });

      const aiAnalysis = JSON.parse(response.choices[0].message.content);

      return {
        ...aiAnalysis,
        basicMetrics: {
          avgWordLength: avgWordLength.toFixed(2),
          avgSentenceLength: avgSentenceLength.toFixed(2),
          totalWords: words.length,
          totalSentences: sentences.length
        }
      };
    } catch (error) {
      console.error('Error analyzing difficulty:', error);
      throw new Error('Failed to analyze difficulty');
    }
  }

  /**
   * Generate personalized study recommendations
   */
  async generateRecommendations(sessionData, userProfile) {
    try {
      const { engagementScore, studyDuration, distractionCount, contentType } = sessionData;
      const { learningStyle, weakAreas, goals } = userProfile;

      const prompt = `As an educational advisor, provide personalized study recommendations based on:

Session Data:
- Engagement Score: ${engagementScore}/100
- Study Duration: ${studyDuration} minutes
- Distractions: ${distractionCount}
- Content Type: ${contentType}

User Profile:
- Learning Style: ${learningStyle}
- Weak Areas: ${weakAreas?.join(', ')}
- Goals: ${goals}

Provide recommendations as JSON:
{
  "immediateActions": ["action 1", "action 2"],
  "studyTechniques": [
    {
      "technique": "technique name",
      "description": "how to apply",
      "expectedBenefit": "what it helps with"
    }
  ],
  "scheduleOptimization": {
    "bestStudyTimes": ["time range 1", "time range 2"],
    "recommendedBreakFrequency": "every X minutes",
    "sessionLength": "X minutes"
  },
  "focusImprovements": ["tip 1", "tip 2"],
  "resourceSuggestions": ["resource 1", "resource 2"],
  "progressGoals": {
    "shortTerm": "1-week goal",
    "mediumTerm": "1-month goal",
    "longTerm": "3-month goal"
  }
}`;

      const response = await openai.chat.completions.create({
        model: this.defaultModel,
        messages: [
          { role: 'system', content: 'You are an expert educational advisor specializing in personalized learning.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 1500,
        response_format: { type: 'json_object' }
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      console.error('Error generating recommendations:', error);
      throw new Error('Failed to generate recommendations');
    }
  }

  /**
   * Generate flashcards from content
   */
  async generateFlashcards(text, count = 10) {
    try {
      const prompt = `Create ${count} effective flashcards from this educational content:

${text.substring(0, 3000)}

Format as JSON:
{
  "flashcards": [
    {
      "front": "question or term",
      "back": "answer or definition",
      "hint": "helpful hint",
      "category": "topic category",
      "difficulty": "easy|medium|hard"
    }
  ]
}`;

      const response = await openai.chat.completions.create({
        model: this.defaultModel,
        messages: [
          { role: 'system', content: 'You are an expert at creating effective study flashcards.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.6,
        max_tokens: 2000,
        response_format: { type: 'json_object' }
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      console.error('Error generating flashcards:', error);
      throw new Error('Failed to generate flashcards');
    }
  }

  /**
   * Analyze session insights using Claude for deeper analysis
   */
  async generateSessionInsights(sessionMetrics) {
    try {
      const {
        duration,
        engagementScore,
        attentionSpans,
        distractions,
        postureQuality,
        eyeStrainIndicators
      } = sessionMetrics;

      const message = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 1500,
        messages: [{
          role: 'user',
          content: `Analyze this study session and provide actionable insights:

Duration: ${duration} minutes
Engagement Score: ${engagementScore}/100
Attention Patterns: ${JSON.stringify(attentionSpans)}
Distractions: ${distractions}
Posture Quality: ${postureQuality}/100
Eye Strain: ${eyeStrainIndicators}

Provide insights in JSON format:
{
  "overallAssessment": "overall summary",
  "strengths": ["strength 1", "strength 2"],
  "areasForImprovement": ["area 1", "area 2"],
  "healthConcerns": ["concern 1", "concern 2"],
  "productivityScore": 0-100,
  "recommendations": ["action 1", "action 2"],
  "comparisonToAverage": "better|average|below",
  "motivationalMessage": "encouraging message"
}`
        }]
      });

      return JSON.parse(message.content[0].text);
    } catch (error) {
      console.error('Error generating insights with Claude:', error);
      // Fallback to OpenAI if Claude fails
      return this.generateFallbackInsights(sessionMetrics);
    }
  }

  /**
   * Fallback insights using OpenAI
   */
  async generateFallbackInsights(sessionMetrics) {
    const prompt = `Analyze this study session: ${JSON.stringify(sessionMetrics)}`;
    
    const response = await openai.chat.completions.create({
      model: this.defaultModel,
      messages: [
        { role: 'system', content: 'You are a study analytics expert.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.6,
      response_format: { type: 'json_object' }
    });

    return JSON.parse(response.choices[0].message.content);
  }

  /**
   * Extract key terms and definitions
   */
  extractKeyTerms(text) {
    const doc = compromise(text);
    
    // Extract nouns and technical terms
    const nouns = doc.nouns().unique().out('array');
    const properNouns = doc.people().unique().out('array');
    
    // Use TF-IDF for importance ranking
    const tfidf = new TfIdf();
    tfidf.addDocument(text);
    
    const terms = [];
    tfidf.listTerms(0).slice(0, 20).forEach(item => {
      if (item.tfidf > 1) {
        terms.push({
          term: item.term,
          importance: item.tfidf,
          category: nouns.includes(item.term) ? 'concept' : 'keyword'
        });
      }
    });

    return terms;
  }

  /**
   * Generate study guide
   */
  async generateStudyGuide(text, highlights, annotations) {
    try {
      const prompt = `Create a comprehensive study guide from this content:

Content:
${text.substring(0, 2500)}

Student Highlights:
${highlights?.map(h => `- ${h.text}`).join('\n')}

Student Notes:
${annotations?.map(a => `- ${a.content}`).join('\n')}

Format as JSON:
{
  "title": "study guide title",
  "overview": "brief overview",
  "sections": [
    {
      "heading": "section name",
      "keyPoints": ["point 1", "point 2"],
      "definitions": {"term": "definition"},
      "examples": ["example 1"],
      "practiceQuestions": ["question 1"]
    }
  ],
  "summary": "final summary",
  "reviewChecklist": ["item 1", "item 2"]
}`;

      const response = await openai.chat.completions.create({
        model: this.defaultModel,
        messages: [
          { role: 'system', content: 'You are an expert at creating study guides.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.6,
        max_tokens: 2500,
        response_format: { type: 'json_object' }
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      console.error('Error generating study guide:', error);
      throw new Error('Failed to generate study guide');
    }
  }
}

// Export singleton instance
export default new AIService();