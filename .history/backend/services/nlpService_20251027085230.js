/**
 * FILE PATH: backend/services/nlpService.js
 * 
 * Natural Language Processing service for text analysis, keyword extraction,
 * topic categorization, and complexity scoring
 */

import natural from 'natural';
import compromise from 'compromise';
import compromiseDates from 'compromise-dates';
import compromiseNumbers from 'compromise-numbers';

// Extend compromise with plugins
compromise.extend(compromiseDates);
compromise.extend(compromiseNumbers);

// Initialize NLP tools
const TfIdf = natural.TfIdf;
const tokenizer = new natural.WordTokenizer();
const sentenceTokenizer = new natural.SentenceTokenizer();
const stemmer = natural.PorterStemmer;
const analyzer = new natural.SentimentAnalyzer('English', stemmer, 'afinn');

/**
 * NLP Service Class
 */
class NLPService {
  constructor() {
    // Common stop words to filter out
    this.stopWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
      'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'be',
      'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will',
      'would', 'should', 'could', 'may', 'might', 'must', 'can', 'this',
      'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they'
    ]);

    // Academic subject keywords
    this.subjectKeywords = {
      mathematics: ['equation', 'theorem', 'proof', 'calculus', 'algebra', 'geometry', 'function', 'derivative', 'integral'],
      physics: ['force', 'energy', 'momentum', 'velocity', 'acceleration', 'quantum', 'particle', 'wave', 'motion'],
      chemistry: ['molecule', 'atom', 'reaction', 'compound', 'element', 'bond', 'solution', 'acid', 'base'],
      biology: ['cell', 'organism', 'dna', 'protein', 'evolution', 'species', 'tissue', 'gene', 'enzyme'],
      computerScience: ['algorithm', 'data', 'structure', 'function', 'variable', 'loop', 'array', 'class', 'object'],
      history: ['century', 'war', 'revolution', 'empire', 'dynasty', 'civilization', 'period', 'era', 'ancient'],
      literature: ['novel', 'poem', 'character', 'theme', 'narrative', 'author', 'plot', 'metaphor', 'symbolism'],
      economics: ['market', 'supply', 'demand', 'price', 'trade', 'economy', 'inflation', 'gdp', 'investment']
    };
  }

  /**
   * Extract keywords from text using TF-IDF
   */
  extractKeywords(text, count = 20) {
    const tfidf = new TfIdf();
    
    // Preprocess text
    const cleanText = this.preprocessText(text);
    tfidf.addDocument(cleanText);

    // Get terms with their TF-IDF scores
    const keywords = [];
    tfidf.listTerms(0).forEach(item => {
      if (
        item.term.length > 2 && 
        !this.stopWords.has(item.term.toLowerCase()) &&
        !/^\d+$/.test(item.term) // Exclude pure numbers
      ) {
        keywords.push({
          term: item.term,
          score: item.tfidf.toFixed(4),
          importance: this.calculateImportance(item.tfidf)
        });
      }
    });

    return keywords.slice(0, count);
  }

  /**
   * Extract key phrases (2-3 word combinations)
   */
  extractKeyPhrases(text, count = 15) {
    const doc = compromise(text);
    
    // Extract noun phrases
    const nounPhrases = doc.nouns().out('array');
    
    // Extract important phrases with adjectives
    const adjectiveNouns = doc.match('#Adjective+ #Noun+').out('array');
    
    // Combine and filter
    const allPhrases = [...new Set([...nounPhrases, ...adjectiveNouns])];
    
    // Score phrases by frequency and importance
    const phraseScores = {};
    allPhrases.forEach(phrase => {
      const normalized = phrase.toLowerCase().trim();
      if (normalized.length > 3 && !this.isStopPhrase(normalized)) {
        phraseScores[normalized] = (phraseScores[normalized] || 0) + 1;
      }
    });

    // Sort by frequency
    const sortedPhrases = Object.entries(phraseScores)
      .sort((a, b) => b[1] - a[1])
      .slice(0, count)
      .map(([phrase, frequency]) => ({
        phrase,
        frequency,
        type: this.classifyPhrase(phrase)
      }));

    return sortedPhrases;
  }

  /**
   * Categorize text into academic subjects
   */
  categorizeSubject(text) {
    const cleanText = text.toLowerCase();
    const words = tokenizer.tokenize(cleanText);
    
    const scores = {};
    
    // Calculate relevance score for each subject
    Object.entries(this.subjectKeywords).forEach(([subject, keywords]) => {
      let score = 0;
      keywords.forEach(keyword => {
        const count = words.filter(word => 
          word.includes(keyword) || keyword.includes(word)
        ).length;
        score += count;
      });
      scores[subject] = score;
    });

    // Sort subjects by relevance
    const sortedSubjects = Object.entries(scores)
      .sort((a, b) => b[1] - a[1])
      .filter(([_, score]) => score > 0)
      .map(([subject, score]) => ({
        subject: this.formatSubjectName(subject),
        relevance: score,
        confidence: this.calculateConfidence(score, words.length)
      }));

    return {
      primary: sortedSubjects[0] || { subject: 'General', relevance: 0, confidence: 0 },
      secondary: sortedSubjects.slice(1, 3),
      all: sortedSubjects
    };
  }

  /**
   * Analyze text complexity and reading level
   */
  analyzeComplexity(text) {
    const sentences = sentenceTokenizer.tokenize(text);
    const words = tokenizer.tokenize(text);
    const doc = compromise(text);

    // Calculate basic metrics
    const avgWordLength = words.reduce((sum, word) => sum + word.length, 0) / words.length;
    const avgSentenceLength = words.length / sentences.length;
    const syllableCount = this.countSyllables(text);

    // Flesch Reading Ease Score
    const fleschScore = 206.835 - 1.015 * avgSentenceLength - 84.6 * (syllableCount / words.length);
    
    // Flesch-Kincaid Grade Level
    const gradeLevel = 0.39 * avgSentenceLength + 11.8 * (syllableCount / words.length) - 15.59;

    // Count complex words (3+ syllables)
    const complexWords = words.filter(word => this.countWordSyllables(word) >= 3).length;
    const complexWordRatio = complexWords / words.length;

    // Analyze vocabulary sophistication
    const uniqueWords = new Set(words.map(w => w.toLowerCase())).size;
    const lexicalDiversity = uniqueWords / words.length;

    // Count technical terms
    const technicalTerms = this.identifyTechnicalTerms(text);

    return {
      readabilityScore: Math.max(0, Math.min(100, fleschScore)).toFixed(1),
      gradeLevel: Math.max(0, gradeLevel).toFixed(1),
      readingLevel: this.getReadingLevel(gradeLevel),
      metrics: {
        totalWords: words.length,
        uniqueWords,
        totalSentences: sentences.length,
        avgWordLength: avgWordLength.toFixed(2),
        avgSentenceLength: avgSentenceLength.toFixed(2),
        syllablesPerWord: (syllableCount / words.length).toFixed(2),
        complexWordRatio: (complexWordRatio * 100).toFixed(1) + '%',
        lexicalDiversity: (lexicalDiversity * 100).toFixed(1) + '%'
      },
      vocabulary: {
        technicalTermCount: technicalTerms.length,
        technicalTerms: technicalTerms.slice(0, 10),
        sophistication: this.assessVocabularySophistication(lexicalDiversity, complexWordRatio)
      },
      estimatedReadingTime: Math.ceil(words.length / 200) // 200 words per minute
    };
  }

  /**
   * Extract named entities (people, places, organizations)
   */
  extractEntities(text) {
    const doc = compromise(text);

    return {
      people: doc.people().out('array').map(p => p.trim()),
      places: doc.places().out('array').map(p => p.trim()),
      organizations: doc.organizations().out('array').map(o => o.trim()),
      dates: doc.dates().out('array').map(d => d.trim()),
      numbers: doc.numbers().out('array').map(n => n.trim()),
      topics: doc.topics().out('array').map(t => t.trim())
    };
  }

  /**
   * Analyze sentiment of text
   */
  analyzeSentiment(text) {
    const words = tokenizer.tokenize(text.toLowerCase());
    const sentimentScore = analyzer.getSentiment(words);

    // Normalize score to -1 to 1 range
    const normalizedScore = Math.max(-1, Math.min(1, sentimentScore / 5));

    return {
      score: normalizedScore.toFixed(3),
      sentiment: this.getSentimentLabel(normalizedScore),
      confidence: Math.abs(normalizedScore).toFixed(3),
      tone: this.analyzeTone(text)
    };
  }

  /**
   * Generate text summary
   */
  generateSummary(text, sentenceCount = 3) {
    const sentences = sentenceTokenizer.tokenize(text);
    
    if (sentences.length <= sentenceCount) {
      return {
        summary: text,
        compression: 1,
        sentences: sentences.length
      };
    }

    // Score sentences by importance
    const tfidf = new TfIdf();
    sentences.forEach(sentence => {
      tfidf.addDocument(sentence.toLowerCase());
    });

    // Calculate sentence scores
    const sentenceScores = sentences.map((sentence, index) => {
      let score = 0;
      const words = tokenizer.tokenize(sentence.toLowerCase());
      
      words.forEach(word => {
        if (!this.stopWords.has(word)) {
          tfidf.tfidfs(word, (i, measure) => {
            if (i === index) score += measure;
          });
        }
      });

      return {
        sentence,
        score,
        index,
        position: index / sentences.length // Bias towards beginning
      };
    });

    // Adjust scores with position bias (earlier sentences are often more important)
    sentenceScores.forEach(item => {
      item.score *= (1 + (1 - item.position) * 0.2);
    });

    // Select top sentences and maintain order
    const topSentences = sentenceScores
      .sort((a, b) => b.score - a.score)
      .slice(0, sentenceCount)
      .sort((a, b) => a.index - b.index)
      .map(item => item.sentence);

    return {
      summary: topSentences.join(' '),
      compression: (topSentences.length / sentences.length).toFixed(2),
      sentences: topSentences.length,
      originalSentences: sentences.length
    };
  }

  /**
   * Identify main topics and themes
   */
  identifyTopics(text, topicCount = 5) {
    const doc = compromise(text);
    
    // Extract various linguistic features
    const nouns = doc.nouns().out('array');
    const verbs = doc.verbs().out('array');
    const adjectives = doc.adjectives().out('array');

    // Use TF-IDF for topic identification
    const keywords = this.extractKeywords(text, topicCount * 2);
    const phrases = this.extractKeyPhrases(text, topicCount);

    // Combine and cluster similar topics
    const topics = [];
    
    keywords.slice(0, topicCount).forEach(keyword => {
      const relatedPhrases = phrases.filter(p => 
        p.phrase.includes(keyword.term.toLowerCase())
      );

      topics.push({
        topic: keyword.term,
        relevance: parseFloat(keyword.score),
        type: 'keyword',
        relatedConcepts: relatedPhrases.map(p => p.phrase).slice(0, 3)
      });
    });

    return topics;
  }

  /**
   * Compare two texts for similarity
   */
  calculateSimilarity(text1, text2) {
    const words1 = new Set(tokenizer.tokenize(text1.toLowerCase()));
    const words2 = new Set(tokenizer.tokenize(text2.toLowerCase()));

    // Jaccard similarity
    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);
    const jaccardSimilarity = intersection.size / union.size;

    // Cosine similarity using TF-IDF
    const tfidf = new TfIdf();
    tfidf.addDocument(text1);
    tfidf.addDocument(text2);

    let dotProduct = 0;
    let magnitude1 = 0;
    let magnitude2 = 0;

    const allTerms = new Set();
    tfidf.listTerms(0).forEach(item => allTerms.add(item.term));
    tfidf.listTerms(1).forEach(item => allTerms.add(item.term));

    allTerms.forEach(term => {
      let tfidf1 = 0, tfidf2 = 0;
      tfidf.tfidfs(term, (i, measure) => {
        if (i === 0) tfidf1 = measure;
        if (i === 1) tfidf2 = measure;
      });
      dotProduct += tfidf1 * tfidf2;
      magnitude1 += tfidf1 * tfidf1;
      magnitude2 += tfidf2 * tfidf2;
    });

    const cosineSimilarity = dotProduct / (Math.sqrt(magnitude1) * Math.sqrt(magnitude2));

    return {
      jaccardSimilarity: jaccardSimilarity.toFixed(3),
      cosineSimilarity: cosineSimilarity.toFixed(3),
      overallSimilarity: ((jaccardSimilarity + cosineSimilarity) / 2).toFixed(3),
      similarityLevel: this.getSimilarityLevel((jaccardSimilarity + cosineSimilarity) / 2)
    };
  }

  // ==================== HELPER METHODS ====================

  /**
   * Preprocess text for analysis
   */
  preprocessText(text) {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ') // Remove punctuation
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
  }

  /**
   * Calculate importance level
   */
  calculateImportance(score) {
    if (score > 0.1) return 'high';
    if (score > 0.05) return 'medium';
    return 'low';
  }

  /**
   * Check if phrase is a stop phrase
   */
  isStopPhrase(phrase) {
    const stopPhrases = ['the', 'this is', 'that is', 'it is', 'there are'];
    return stopPhrases.some(sp => phrase.includes(sp));
  }

  /**
   * Classify phrase type
   */
  classifyPhrase(phrase) {
    const doc = compromise(phrase);
    if (doc.match('#Adjective #Noun').found) return 'descriptive';
    if (doc.match('#Verb #Noun').found) return 'action';
    return 'nominal';
  }

  /**
   * Count syllables in text
   */
  countSyllables(text) {
    const words = tokenizer.tokenize(text);
    return words.reduce((total, word) => total + this.countWordSyllables(word), 0);
  }

  /**
   * Count syllables in a single word
   */
  countWordSyllables(word) {
    word = word.toLowerCase().replace(/[^a-z]/g, '');
    if (word.length <= 3) return 1;
    
    const vowels = word.match(/[aeiouy]+/g);
    if (!vowels) return 1;
    
    let count = vowels.length;
    if (word.endsWith('e')) count--;
    if (word.endsWith('le') && word.length > 2) count++;
    
    return Math.max(1, count);
  }

  /**
   * Get reading level label
   */
  getReadingLevel(gradeLevel) {
    if (gradeLevel < 6) return 'Elementary';
    if (gradeLevel < 9) return 'Middle School';
    if (gradeLevel < 13) return 'High School';
    if (gradeLevel < 16) return 'Undergraduate';
    return 'Graduate';
  }

  /**
   * Identify technical terms
   */
  identifyTechnicalTerms(text) {
    const doc = compromise(text);
    const terms = [];

    // Look for capitalized terms (often technical)
    const capitalizedTerms = doc.match('#Acronym').out('array');
    terms.push(...capitalizedTerms);

    // Look for complex compound words
    const words = tokenizer.tokenize(text);
    words.forEach(word => {
      if (word.length > 8 && this.countWordSyllables(word) >= 3) {
        terms.push(word);
      }
    });

    return [...new Set(terms)].slice(0, 20);
  }

  /**
   * Assess vocabulary sophistication
   */
  assessVocabularySophistication(diversity, complexRatio) {
    const score = (diversity * 0.6 + complexRatio * 0.4) * 100;
    if (score > 60) return 'Advanced';
    if (score > 40) return 'Intermediate';
    return 'Basic';
  }

  /**
   * Get sentiment label
   */
  getSentimentLabel(score) {
    if (score > 0.3) return 'Positive';
    if (score < -0.3) return 'Negative';
    return 'Neutral';
  }

  /**
   * Analyze tone of text
   */
  analyzeTone(text) {
    const doc = compromise(text);
    
    const hasQuestions = doc.questions().found;
    const hasExclamations = text.includes('!');
    const hasImperatives = doc.match('#Imperative').found;
    
    const tones = [];
    if (hasQuestions) tones.push('Inquisitive');
    if (hasExclamations) tones.push('Emphatic');
    if (hasImperatives) tones.push('Directive');
    
    return tones.length > 0 ? tones : ['Neutral'];
  }

  /**
   * Calculate confidence score
   */
  calculateConfidence(score, totalWords) {
    const normalizedScore = Math.min(score / (totalWords * 0.1), 1);
    return (normalizedScore * 100).toFixed(1);
  }

  /**
   * Format subject name
   */
  formatSubjectName(subject) {
    return subject
      .replace(/([A-Z])/g, ' $1')
      .trim()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  /**
   * Get similarity level label
   */
  getSimilarityLevel(score) {
    if (score > 0.7) return 'Very High';
    if (score > 0.5) return 'High';
    if (score > 0.3) return 'Medium';
    if (score > 0.1) return 'Low';
    return 'Very Low';
  }
}

// Export singleton instance
export default new NLPService();