import { ApprovedSkill, ApprovedSkillId } from '../types';

/**
 * MANDATORY ARCHITECTURAL RULE:
 * CareerPath AI permits ONLY these six technical skills.
 * Any other subject (C, C++, Java, Aptitude, OS, Networks) is strictly forbidden.
 */
export const APPROVED_SKILLS: readonly ApprovedSkill[] = [
  {
    id: 'python',
    name: 'Python',
    code: 'SKILL_01',
    domain: 'Core Programming',
    description: 'Data structures, standard library, decorators, generators, memory model, and idiomatic Python 3.',
    minQuestions: 8,
    maxQuestions: 10,
    coreTopics: ['Data Types & Mutability', 'Functions & Closures', 'Generators & Iterators', 'Decorators', 'OOP in Python', 'File I/O & Exceptions'],
  },
  {
    id: 'oops',
    name: 'OOPs',
    code: 'SKILL_02',
    domain: 'Object-Oriented Programming',
    description: 'Core OOP tenets, encapsulation, inheritance models, polymorphism, abstraction, and SOLID design patterns.',
    minQuestions: 8,
    maxQuestions: 10,
    coreTopics: ['Encapsulation & Abstraction', 'Polymorphism (Runtime/Compile)', 'Multiple & Multi-level Inheritance', 'SOLID Principles', 'Design Patterns', 'Coupling & Cohesion'],
  },
  {
    id: 'dsa',
    name: 'Data Structures',
    code: 'SKILL_03',
    domain: 'Core Computer Science',
    description: 'Linear & non-linear structures: arrays, linked lists, stacks, queues, binary trees, BSTs, heaps, and hash maps.',
    minQuestions: 8,
    maxQuestions: 10,
    coreTopics: ['Arrays & Strings', 'Singly & Doubly Linked Lists', 'Stacks & Queues', 'Binary Trees & BSTs', 'Min/Max Heaps', 'Hash Maps & Collision Resolution'],
  },
  {
    id: 'algorithms',
    name: 'Algorithms',
    code: 'SKILL_04',
    domain: 'Problem Solving & Analysis',
    description: 'Divide-and-conquer, dynamic programming, greedy algorithms, graph traversals, and asymptotic time/space bounds.',
    minQuestions: 8,
    maxQuestions: 10,
    coreTopics: ['Asymptotic Complexity (Big-O)', 'Sorting & Searching', 'Recursion & Backtracking', 'Dynamic Programming', 'Graph Traversal (BFS/DFS)', 'Greedy Algorithms'],
  },
  {
    id: 'sql',
    name: 'SQL',
    code: 'SKILL_05',
    domain: 'Relational Database Queries',
    description: 'Relational schema design, ANSI SQL, complex inner/outer joins, subqueries, grouping, window functions, and indexing.',
    minQuestions: 8,
    maxQuestions: 10,
    coreTopics: ['DDL & DML Foundations', 'Inner, Left, Right & Full Joins', 'Subqueries & CTEs', 'Aggregate Functions & Group By', 'Window Functions', 'Indexes & Query Optimization'],
  },
  {
    id: 'webdev',
    name: 'Web Development',
    code: 'SKILL_06',
    domain: 'Modern Web Engineering',
    description: 'Client-server architecture, DOM manipulation, asynchronous JavaScript, REST APIs, HTTP/HTTPS lifecycle, and state management.',
    minQuestions: 8,
    maxQuestions: 10,
    coreTopics: ['DOM & Event Lifecycle', 'Asynchronous JS (Promises, Async/Await)', 'HTTP Methods, Headers & Status Codes', 'RESTful API Architecture', 'Client-Side State Management', 'Web Security (CORS, CSRF, XSS)'],
  },
] as const;

export const ASSESSMENT_RULES = {
  totalSkills: 6,
  minQuestionsPerSkill: 8,
  maxQuestionsPerSkill: 10,
  minTotalAssessmentQuestions: 48,
  maxTotalAssessmentQuestions: 60,
  defaultDurationMinutes: 60,
  passingScorePercentage: 60,
} as const;

export function getSkillById(id: string): ApprovedSkill | undefined {
  return APPROVED_SKILLS.find((skill) => skill.id === id);
}

export function isValidSkillId(id: string): id is ApprovedSkillId {
  return APPROVED_SKILLS.some((skill) => skill.id === id);
}
