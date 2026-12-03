-- ==============================================================================
-- CareerPath AI — Migration 002: Seed Assessment Master Data
-- Phase 2: Supabase PostgreSQL Architecture
-- Description: Seeds exclusively the 6 approved technical skills, their core topics,
--              and the immutable assessment question quota configurations.
-- Invariants: No mock student profiles, fabricated questions, or fake attempts.
-- ==============================================================================

-- ==============================================================================
-- 1. SEED THE SIX MANDATORY TECHNICAL SKILLS
-- ==============================================================================

INSERT INTO public.skills (skill_code, name, description, is_active, display_order)
VALUES
    (
        'SKILL_01',
        'Python',
        'Core Python programming, data types, standard library, decorators, generators, memory model, and idiomatic Python 3.',
        true,
        1
    ),
    (
        'SKILL_02',
        'OOPs',
        'Core Object-Oriented tenets: encapsulation, inheritance hierarchies, polymorphism, abstraction, and SOLID design principles.',
        true,
        2
    ),
    (
        'SKILL_03',
        'Data Structures',
        'Linear and non-linear data structures: arrays, linked lists, stacks, queues, trees, heaps, hash tables, and graphs.',
        true,
        3
    ),
    (
        'SKILL_04',
        'Algorithms',
        'Algorithmic problem solving, asymptotic complexity (Big-O), recursion, divide-and-conquer, dynamic programming, and greedy algorithms.',
        true,
        4
    ),
    (
        'SKILL_05',
        'SQL',
        'Relational schema design, ANSI SQL, joins, subqueries, grouping, window functions, indexing, and query optimization.',
        true,
        5
    ),
    (
        'SKILL_06',
        'Web Development',
        'Modern web architecture, DOM lifecycle, asynchronous JavaScript, HTTP/REST protocols, client state management, and web security.',
        true,
        6
    )
ON CONFLICT (skill_code) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    is_active = EXCLUDED.is_active,
    display_order = EXCLUDED.display_order,
    updated_at = NOW();

-- ==============================================================================
-- 2. SEED CORE TOPICS FOR EACH OF THE SIX SKILLS
-- ==============================================================================

-- 2.1 Python Topics
DO $$
DECLARE
    v_skill_id UUID;
BEGIN
    SELECT id INTO v_skill_id FROM public.skills WHERE skill_code = 'SKILL_01';

    INSERT INTO public.skill_topics (skill_id, topic_name, description, display_order)
    VALUES
        (v_skill_id, 'Data Types & Mutability', 'Primitive types, sequences, mutability rules, and memory references.', 1),
        (v_skill_id, 'Functions & Closures', 'Scoping rules (LEGB), first-class functions, closures, and higher-order constructs.', 2),
        (v_skill_id, 'Generators & Iterators', 'Iterator protocol, yield statements, generator expressions, and memory streaming.', 3),
        (v_skill_id, 'Decorators', 'Function and class decorators, functools.wraps, and parameterized decorators.', 4),
        (v_skill_id, 'OOP in Python', 'Dunder methods, class/static methods, MRO, and multiple inheritance.', 5),
        (v_skill_id, 'File I/O & Exceptions', 'Context managers, custom exceptions, file streams, and error propagation.', 6)
    ON CONFLICT (skill_id, topic_name) DO UPDATE SET
        description = EXCLUDED.description,
        display_order = EXCLUDED.display_order,
        updated_at = NOW();
END $$;

-- 2.2 OOPs Topics
DO $$
DECLARE
    v_skill_id UUID;
BEGIN
    SELECT id INTO v_skill_id FROM public.skills WHERE skill_code = 'SKILL_02';

    INSERT INTO public.skill_topics (skill_id, topic_name, description, display_order)
    VALUES
        (v_skill_id, 'Encapsulation & Abstraction', 'Access modifiers, information hiding, abstract classes, and pure interfaces.', 1),
        (v_skill_id, 'Polymorphism (Runtime/Compile)', 'Method overloading, dynamic method dispatch, and virtual function tables.', 2),
        (v_skill_id, 'Inheritance Models', 'Single, multi-level, hierarchical, multiple inheritance, and diamond resolution.', 3),
        (v_skill_id, 'SOLID Principles', 'Single Responsibility, Open-Closed, Liskov Substitution, Interface Segregation, Dependency Inversion.', 4),
        (v_skill_id, 'Design Patterns', 'Creational, Structural, and Behavioral patterns (Singleton, Factory, Observer, Strategy).', 5),
        (v_skill_id, 'Coupling & Cohesion', 'Architectural modularity, high cohesion, loose coupling, and dependency injection.', 6)
    ON CONFLICT (skill_id, topic_name) DO UPDATE SET
        description = EXCLUDED.description,
        display_order = EXCLUDED.display_order,
        updated_at = NOW();
END $$;

-- 2.3 Data Structures Topics
DO $$
DECLARE
    v_skill_id UUID;
BEGIN
    SELECT id INTO v_skill_id FROM public.skills WHERE skill_code = 'SKILL_03';

    INSERT INTO public.skill_topics (skill_id, topic_name, description, display_order)
    VALUES
        (v_skill_id, 'Arrays & Strings', 'Contiguous memory, sliding window, two-pointer techniques, and string manipulations.', 1),
        (v_skill_id, 'Linked Lists', 'Singly, doubly, and circular linked lists with pointer manipulation algorithms.', 2),
        (v_skill_id, 'Stacks & Queues', 'LIFO/FIFO abstractions, monotonic stacks, priority queues, and deque mechanics.', 3),
        (v_skill_id, 'Binary Trees & BSTs', 'Tree traversals (inorder/preorder/postorder), BST search/insert, and height balancing.', 4),
        (v_skill_id, 'Min/Max Heaps', 'Complete binary trees, heapify invariants, priority queues, and heapsort mechanics.', 5),
        (v_skill_id, 'Hash Tables & Collision Resolution', 'Hashing functions, separate chaining, open addressing, and load factor management.', 6)
    ON CONFLICT (skill_id, topic_name) DO UPDATE SET
        description = EXCLUDED.description,
        display_order = EXCLUDED.display_order,
        updated_at = NOW();
END $$;

-- 2.4 Algorithms Topics
DO $$
DECLARE
    v_skill_id UUID;
BEGIN
    SELECT id INTO v_skill_id FROM public.skills WHERE skill_code = 'SKILL_04';

    INSERT INTO public.skill_topics (skill_id, topic_name, description, display_order)
    VALUES
        (v_skill_id, 'Asymptotic Complexity (Big-O)', 'Worst-case, average-case, and best-case analysis; space-time trade-offs.', 1),
        (v_skill_id, 'Sorting & Searching', 'Quicksort, Mergesort, Binary search variants, and inversion counting.', 2),
        (v_skill_id, 'Recursion & Backtracking', 'Recursive call stacks, permutations, combinations, and pruning techniques.', 3),
        (v_skill_id, 'Dynamic Programming', 'Optimal substructure, overlapping subproblems, memoization, and tabulation.', 4),
        (v_skill_id, 'Graph Traversal (BFS/DFS)', 'Adjacency representations, cycle detection, topological sort, and bipartite verification.', 5),
        (v_skill_id, 'Greedy Algorithms', 'Greedy-choice property, interval scheduling, Dijkstra algorithm, and spanning trees.', 6)
    ON CONFLICT (skill_id, topic_name) DO UPDATE SET
        description = EXCLUDED.description,
        display_order = EXCLUDED.display_order,
        updated_at = NOW();
END $$;

-- 2.5 SQL Topics
DO $$
DECLARE
    v_skill_id UUID;
BEGIN
    SELECT id INTO v_skill_id FROM public.skills WHERE skill_code = 'SKILL_05';

    INSERT INTO public.skill_topics (skill_id, topic_name, description, display_order)
    VALUES
        (v_skill_id, 'DDL & DML Foundations', 'Schema definitions, constraints, transactions (ACID), and data modification.', 1),
        (v_skill_id, 'Relational Joins', 'Inner joins, left/right/full outer joins, cross joins, and multi-table joins.', 2),
        (v_skill_id, 'Subqueries & CTEs', 'Correlated subqueries, Common Table Expressions (WITH clause), and recursive CTEs.', 3),
        (v_skill_id, 'Aggregation & Grouping', 'COUNT, SUM, AVG, GROUP BY, HAVING, and multi-level aggregation.', 4),
        (v_skill_id, 'Window Functions', 'ROW_NUMBER(), RANK(), DENSE_RANK(), PARTITION BY, and running calculations.', 5),
        (v_skill_id, 'Indexes & Query Optimization', 'B-tree indexes, execution plans (EXPLAIN ANALYZE), and sargable predicates.', 6)
    ON CONFLICT (skill_id, topic_name) DO UPDATE SET
        description = EXCLUDED.description,
        display_order = EXCLUDED.display_order,
        updated_at = NOW();
END $$;

-- 2.6 Web Development Topics
DO $$
DECLARE
    v_skill_id UUID;
BEGIN
    SELECT id INTO v_skill_id FROM public.skills WHERE skill_code = 'SKILL_06';

    INSERT INTO public.skill_topics (skill_id, topic_name, description, display_order)
    VALUES
        (v_skill_id, 'DOM & Event Lifecycle', 'DOM tree manipulation, event bubbling, event capturing, and event delegation.', 1),
        (v_skill_id, 'Asynchronous JavaScript', 'Event loop, microtasks vs macrotasks, Promises, and async/await error handling.', 2),
        (v_skill_id, 'HTTP Protocols & REST APIs', 'HTTP methods, status codes, headers, preflight OPTIONS, and RESTful resource design.', 3),
        (v_skill_id, 'Client State Management', 'Component lifecycle, reactivity, immutable state updates, and storage persistence.', 4),
        (v_skill_id, 'Web Security', 'Cross-Origin Resource Sharing (CORS), CSRF mitigation, XSS prevention, and Content Security Policy.', 5),
        (v_skill_id, 'Web Performance & Networking', 'Critical rendering path, asset optimization, caching strategies, and lazy loading.', 6)
    ON CONFLICT (skill_id, topic_name) DO UPDATE SET
        description = EXCLUDED.description,
        display_order = EXCLUDED.display_order,
        updated_at = NOW();
END $$;

-- ==============================================================================
-- 3. SEED ASSESSMENT CONFIGURATION FOR ALL SIX SKILLS
-- ==============================================================================
-- Business Invariant: Each skill requires minimum 8, maximum 10, default 8 questions.
-- 6 skills * 8 questions = 48 minimum assessment total questions.
-- 6 skills * 10 questions = 60 maximum assessment total questions.

INSERT INTO public.assessment_skill_config (skill_id, minimum_questions, maximum_questions, default_questions, is_required)
SELECT
    s.id,
    8,
    10,
    8,
    true
FROM public.skills s
ON CONFLICT (skill_id) DO UPDATE SET
    minimum_questions = 8,
    maximum_questions = 10,
    default_questions = 8,
    is_required = true,
    updated_at = NOW();
