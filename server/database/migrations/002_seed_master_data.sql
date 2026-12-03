-- ==============================================================================
-- CareerPath AI — SQLite Migration 002: Master Seed Data
-- Description: Seeds strictly the 6 approved technical skills, 36 skill topics,
--              6 assessment skill configs (8-10 quota -> 48-60 total), 4 career
--              reference profiles & 24 skill requirements, 2 Algorithm Learning
--              categories (DS & Algorithms), 21 published topics with 13-part
--              lessons, prerequisites, practice exercises, and default settings.
--              ZERO fake students, ZERO mock attempts, ZERO synthetic ML active models.
-- ==============================================================================

-- ==============================================================================
-- 1. SIX MANDATORY TECHNICAL SKILLS
-- ==============================================================================

INSERT INTO skills (id, skill_code, name, description, is_active, display_order) VALUES
  ('10000000-0000-4000-8000-000000000001', 'SKILL_01', 'Python', 'Core Python programming, data types, standard library, decorators, generators, memory model, and idiomatic Python 3.', 1, 1),
  ('10000000-0000-4000-8000-000000000002', 'SKILL_02', 'OOPs', 'Core Object-Oriented tenets: encapsulation, inheritance hierarchies, polymorphism, abstraction, and SOLID design principles.', 1, 2),
  ('10000000-0000-4000-8000-000000000003', 'SKILL_03', 'Data Structures', 'Linear and non-linear data structures: arrays, linked lists, stacks, queues, trees, heaps, hash tables, and graphs.', 1, 3),
  ('10000000-0000-4000-8000-000000000004', 'SKILL_04', 'Algorithms', 'Algorithmic problem solving, asymptotic complexity (Big-O), recursion, divide-and-conquer, dynamic programming, and greedy algorithms.', 1, 4),
  ('10000000-0000-4000-8000-000000000005', 'SKILL_05', 'SQL', 'Relational schema design, ANSI SQL, joins, subqueries, grouping, window functions, indexing, and query optimization.', 1, 5),
  ('10000000-0000-4000-8000-000000000006', 'SKILL_06', 'Web Development', 'Modern web architecture, DOM lifecycle, asynchronous JavaScript, HTTP/REST protocols, client state management, and web security.', 1, 6)
ON CONFLICT (skill_code) DO UPDATE SET
  name = excluded.name,
  description = excluded.description,
  is_active = excluded.is_active,
  display_order = excluded.display_order,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');

-- ==============================================================================
-- 2. CORE TOPICS FOR EACH OF THE SIX SKILLS (36 TOPICS)
-- ==============================================================================

INSERT INTO skill_topics (id, skill_id, topic_name, description, is_active, display_order) VALUES
  -- Python (SKILL_01)
  ('20000000-0000-4000-8000-000000000101', (SELECT id FROM skills WHERE skill_code='SKILL_01'), 'Data Types & Mutability', 'Primitive types, sequences, mutability rules, and memory references.', 1, 1),
  ('20000000-0000-4000-8000-000000000102', (SELECT id FROM skills WHERE skill_code='SKILL_01'), 'Functions & Closures', 'Scoping rules (LEGB), first-class functions, closures, and higher-order constructs.', 1, 2),
  ('20000000-0000-4000-8000-000000000103', (SELECT id FROM skills WHERE skill_code='SKILL_01'), 'Generators & Iterators', 'Iterator protocol, yield statements, generator expressions, and memory streaming.', 1, 3),
  ('20000000-0000-4000-8000-000000000104', (SELECT id FROM skills WHERE skill_code='SKILL_01'), 'Decorators', 'Function and class decorators, functools.wraps, and parameterized decorators.', 1, 4),
  ('20000000-0000-4000-8000-000000000105', (SELECT id FROM skills WHERE skill_code='SKILL_01'), 'OOP in Python', 'Dunder methods, class/static methods, MRO, and multiple inheritance.', 1, 5),
  ('20000000-0000-4000-8000-000000000106', (SELECT id FROM skills WHERE skill_code='SKILL_01'), 'File I/O & Exceptions', 'Context managers, custom exceptions, file streams, and error propagation.', 1, 6),
  -- OOPs (SKILL_02)
  ('20000000-0000-4000-8000-000000000201', (SELECT id FROM skills WHERE skill_code='SKILL_02'), 'Encapsulation & Abstraction', 'Access modifiers, information hiding, abstract classes, and pure interfaces.', 1, 1),
  ('20000000-0000-4000-8000-000000000202', (SELECT id FROM skills WHERE skill_code='SKILL_02'), 'Polymorphism (Runtime/Compile)', 'Method overloading, dynamic method dispatch, and virtual function tables.', 1, 2),
  ('20000000-0000-4000-8000-000000000203', (SELECT id FROM skills WHERE skill_code='SKILL_02'), 'Inheritance Models', 'Single, multi-level, hierarchical, multiple inheritance, and diamond resolution.', 1, 3),
  ('20000000-0000-4000-8000-000000000204', (SELECT id FROM skills WHERE skill_code='SKILL_02'), 'SOLID Principles', 'Single Responsibility, Open-Closed, Liskov Substitution, Interface Segregation, Dependency Inversion.', 1, 4),
  ('20000000-0000-4000-8000-000000000205', (SELECT id FROM skills WHERE skill_code='SKILL_02'), 'Design Patterns', 'Creational, Structural, and Behavioral patterns (Singleton, Factory, Observer, Strategy).', 1, 5),
  ('20000000-0000-4000-8000-000000000206', (SELECT id FROM skills WHERE skill_code='SKILL_02'), 'Coupling & Cohesion', 'Architectural modularity, high cohesion, loose coupling, and dependency injection.', 1, 6),
  -- Data Structures (SKILL_03)
  ('20000000-0000-4000-8000-000000000301', (SELECT id FROM skills WHERE skill_code='SKILL_03'), 'Arrays & Strings', 'Contiguous memory, sliding window, two-pointer techniques, and string manipulations.', 1, 1),
  ('20000000-0000-4000-8000-000000000302', (SELECT id FROM skills WHERE skill_code='SKILL_03'), 'Linked Lists', 'Singly, doubly, and circular linked lists with pointer manipulation algorithms.', 1, 2),
  ('20000000-0000-4000-8000-000000000303', (SELECT id FROM skills WHERE skill_code='SKILL_03'), 'Stacks & Queues', 'LIFO/FIFO abstractions, monotonic stacks, priority queues, and deque mechanics.', 1, 3),
  ('20000000-0000-4000-8000-000000000304', (SELECT id FROM skills WHERE skill_code='SKILL_03'), 'Binary Trees & BSTs', 'Tree traversals (inorder/preorder/postorder), BST search/insert, and height balancing.', 1, 4),
  ('20000000-0000-4000-8000-000000000305', (SELECT id FROM skills WHERE skill_code='SKILL_03'), 'Min/Max Heaps', 'Complete binary trees, heapify invariants, priority queues, and heapsort mechanics.', 1, 5),
  ('20000000-0000-4000-8000-000000000306', (SELECT id FROM skills WHERE skill_code='SKILL_03'), 'Hash Tables & Collision Resolution', 'Hashing functions, separate chaining, open addressing, and load factor management.', 1, 6),
  -- Algorithms (SKILL_04)
  ('20000000-0000-4000-8000-000000000401', (SELECT id FROM skills WHERE skill_code='SKILL_04'), 'Asymptotic Complexity (Big-O)', 'Worst-case, average-case, and best-case analysis; space-time trade-offs.', 1, 1),
  ('20000000-0000-4000-8000-000000000402', (SELECT id FROM skills WHERE skill_code='SKILL_04'), 'Sorting & Searching', 'Quicksort, Mergesort, Binary search variants, and inversion counting.', 1, 2),
  ('20000000-0000-4000-8000-000000000403', (SELECT id FROM skills WHERE skill_code='SKILL_04'), 'Recursion & Backtracking', 'Recursive call stacks, permutations, combinations, and pruning techniques.', 1, 3),
  ('20000000-0000-4000-8000-000000000404', (SELECT id FROM skills WHERE skill_code='SKILL_04'), 'Dynamic Programming', 'Optimal substructure, overlapping subproblems, memoization, and tabulation.', 1, 4),
  ('20000000-0000-4000-8000-000000000405', (SELECT id FROM skills WHERE skill_code='SKILL_04'), 'Graph Traversal (BFS/DFS)', 'Adjacency representations, cycle detection, topological sort, and bipartite verification.', 1, 5),
  ('20000000-0000-4000-8000-000000000406', (SELECT id FROM skills WHERE skill_code='SKILL_04'), 'Greedy Algorithms', 'Greedy-choice property, interval scheduling, Dijkstra algorithm, and spanning trees.', 1, 6),
  -- SQL (SKILL_05)
  ('20000000-0000-4000-8000-000000000501', (SELECT id FROM skills WHERE skill_code='SKILL_05'), 'DDL & DML Foundations', 'Schema definitions, constraints, transactions (ACID), and data modification.', 1, 1),
  ('20000000-0000-4000-8000-000000000502', (SELECT id FROM skills WHERE skill_code='SKILL_05'), 'Relational Joins', 'Inner joins, left/right/full outer joins, cross joins, and multi-table joins.', 1, 2),
  ('20000000-0000-4000-8000-000000000503', (SELECT id FROM skills WHERE skill_code='SKILL_05'), 'Subqueries & CTEs', 'Correlated subqueries, Common Table Expressions (WITH clause), and recursive CTEs.', 1, 3),
  ('20000000-0000-4000-8000-000000000504', (SELECT id FROM skills WHERE skill_code='SKILL_05'), 'Aggregation & Grouping', 'COUNT, SUM, AVG, GROUP BY, HAVING, and multi-level aggregation.', 1, 4),
  ('20000000-0000-4000-8000-000000000505', (SELECT id FROM skills WHERE skill_code='SKILL_05'), 'Window Functions', 'ROW_NUMBER(), RANK(), DENSE_RANK(), PARTITION BY, and running calculations.', 1, 5),
  ('20000000-0000-4000-8000-000000000506', (SELECT id FROM skills WHERE skill_code='SKILL_05'), 'Indexes & Query Optimization', 'B-tree indexes, execution plans (EXPLAIN ANALYZE), and sargable predicates.', 1, 6),
  -- Web Development (SKILL_06)
  ('20000000-0000-4000-8000-000000000601', (SELECT id FROM skills WHERE skill_code='SKILL_06'), 'DOM & Event Lifecycle', 'DOM tree manipulation, event bubbling, event capturing, and event delegation.', 1, 1),
  ('20000000-0000-4000-8000-000000000602', (SELECT id FROM skills WHERE skill_code='SKILL_06'), 'Asynchronous JavaScript', 'Event loop, microtasks vs macrotasks, Promises, and async/await error handling.', 1, 2),
  ('20000000-0000-4000-8000-000000000603', (SELECT id FROM skills WHERE skill_code='SKILL_06'), 'HTTP Protocols & REST APIs', 'HTTP methods, status codes, headers, preflight OPTIONS, and RESTful resource design.', 1, 3),
  ('20000000-0000-4000-8000-000000000604', (SELECT id FROM skills WHERE skill_code='SKILL_06'), 'Client State Management', 'Component lifecycle, reactivity, immutable state updates, and storage persistence.', 1, 4),
  ('20000000-0000-4000-8000-000000000605', (SELECT id FROM skills WHERE skill_code='SKILL_06'), 'Web Security', 'Cross-Origin Resource Sharing (CORS), CSRF mitigation, XSS prevention, and Content Security Policy.', 1, 5),
  ('20000000-0000-4000-8000-000000000606', (SELECT id FROM skills WHERE skill_code='SKILL_06'), 'Web Performance & Networking', 'Critical rendering path, asset optimization, caching strategies, and lazy loading.', 1, 6)
ON CONFLICT (skill_id, topic_name) DO UPDATE SET
  description = excluded.description,
  display_order = excluded.display_order,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');

-- ==============================================================================
-- 3. ASSESSMENT SKILL CONFIGURATION (8-10 PER SKILL -> 48-60 TOTAL)
-- ==============================================================================

INSERT INTO assessment_skill_config (id, skill_id, minimum_questions, maximum_questions, default_questions, is_required)
SELECT
  replace(s.id, '10000000-', '30000000-'),
  s.id,
  8,
  10,
  8,
  1
FROM skills s
WHERE 1 = 1
ON CONFLICT (skill_id) DO UPDATE SET
  minimum_questions = 8,
  maximum_questions = 10,
  default_questions = 8,
  is_required = 1,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');

-- ==============================================================================
-- 4. CAREER PROFILES & SKILL REQUIREMENTS (CURATED PROJECT REFERENCE VALUES)
-- ==============================================================================

INSERT INTO career_profiles (id, career_code, career_title, career_description, is_active, data_source, provenance_notes) VALUES
  ('40000000-0000-4000-8000-000000000001', 'CAREER_BACKEND', 'Backend Systems Engineer', 'Designs server-side APIs, relational schemas, concurrency-safe services, and efficient data processing pipelines.', 1, 'Curated Project Reference Values (Educational Guidance Only)', 'Initial academic reference profile emphasizing Python, OOPs, Algorithms, and SQL. Editable by institutional admins.'),
  ('40000000-0000-4000-8000-000000000002', 'CAREER_FULLSTACK', 'Full-Stack Web Engineer', 'Builds end-to-end web applications combining browser architecture, RESTful services, state management, and relational storage.', 1, 'Curated Project Reference Values (Educational Guidance Only)', 'Initial academic reference profile emphasizing Web Development, SQL, OOPs, and Data Structures. Editable by institutional admins.'),
  ('40000000-0000-4000-8000-000000000003', 'CAREER_DATA_ENG', 'Data & Analytics Engineer', 'Constructs analytical SQL queries, Python ETL pipelines, and efficient data structures for scalable reporting.', 1, 'Curated Project Reference Values (Educational Guidance Only)', 'Initial academic reference profile emphasizing SQL, Python, Data Structures, and Algorithms. Editable by institutional admins.'),
  ('40000000-0000-4000-8000-000000000004', 'CAREER_CORE_SWE', 'Software Engineer — Core CS & Algorithms', 'Focuses on foundational computer science problem solving, modular object-oriented software design, and asymptotic optimization.', 1, 'Curated Project Reference Values (Educational Guidance Only)', 'Initial academic reference profile emphasizing Data Structures, Algorithms, OOPs, and Python. Editable by institutional admins.')
ON CONFLICT (career_code) DO NOTHING;

INSERT INTO career_skill_requirements (id, career_profile_id, skill_id, target_proficiency, importance_weight, importance_tier, evidence_rationale, data_source) VALUES
  -- Backend Systems Engineer
  ('41000000-0000-4000-8000-000000000101', (SELECT id FROM career_profiles WHERE career_code='CAREER_BACKEND'), (SELECT id FROM skills WHERE skill_code='SKILL_01'), 75.00, 1.40, 'critical', 'Server-side scripting, concurrency, and service logic.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000102', (SELECT id FROM career_profiles WHERE career_code='CAREER_BACKEND'), (SELECT id FROM skills WHERE skill_code='SKILL_02'), 75.00, 1.30, 'critical', 'Maintainable service abstractions and modular design patterns.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000103', (SELECT id FROM career_profiles WHERE career_code='CAREER_BACKEND'), (SELECT id FROM skills WHERE skill_code='SKILL_03'), 70.00, 1.20, 'core', 'In-memory caching, queues, trees, and hash lookups.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000104', (SELECT id FROM career_profiles WHERE career_code='CAREER_BACKEND'), (SELECT id FROM skills WHERE skill_code='SKILL_04'), 70.00, 1.15, 'core', 'Latency-aware complexity and graph/search reasoning.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000105', (SELECT id FROM career_profiles WHERE career_code='CAREER_BACKEND'), (SELECT id FROM skills WHERE skill_code='SKILL_05'), 80.00, 1.50, 'critical', 'Schema design, transactions, joins, and query tuning.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000106', (SELECT id FROM career_profiles WHERE career_code='CAREER_BACKEND'), (SELECT id FROM skills WHERE skill_code='SKILL_06'), 65.00, 1.00, 'supporting', 'HTTP/REST contracts, auth headers, and API security.', 'Curated Project Reference Values'),
  -- Full-Stack Web Engineer
  ('41000000-0000-4000-8000-000000000201', (SELECT id FROM career_profiles WHERE career_code='CAREER_FULLSTACK'), (SELECT id FROM skills WHERE skill_code='SKILL_01'), 65.00, 1.00, 'core', 'Backend service scripting and API integration.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000202', (SELECT id FROM career_profiles WHERE career_code='CAREER_FULLSTACK'), (SELECT id FROM skills WHERE skill_code='SKILL_02'), 70.00, 1.15, 'core', 'Component/domain modeling and reusable architecture.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000203', (SELECT id FROM career_profiles WHERE career_code='CAREER_FULLSTACK'), (SELECT id FROM skills WHERE skill_code='SKILL_03'), 65.00, 1.05, 'core', 'Client/server state structures and tree/map operations.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000204', (SELECT id FROM career_profiles WHERE career_code='CAREER_FULLSTACK'), (SELECT id FROM skills WHERE skill_code='SKILL_04'), 60.00, 0.95, 'supporting', 'Core problem solving and search/sort efficiency.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000205', (SELECT id FROM career_profiles WHERE career_code='CAREER_FULLSTACK'), (SELECT id FROM skills WHERE skill_code='SKILL_05'), 75.00, 1.30, 'critical', 'Application persistence, relational modeling, and queries.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000206', (SELECT id FROM career_profiles WHERE career_code='CAREER_FULLSTACK'), (SELECT id FROM skills WHERE skill_code='SKILL_06'), 85.00, 1.55, 'critical', 'DOM lifecycle, async JS, REST, state management, and web security.', 'Curated Project Reference Values'),
  -- Data & Analytics Engineer
  ('41000000-0000-4000-8000-000000000301', (SELECT id FROM career_profiles WHERE career_code='CAREER_DATA_ENG'), (SELECT id FROM skills WHERE skill_code='SKILL_01'), 80.00, 1.45, 'critical', 'Data transformation scripts, iterators, and automation.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000302', (SELECT id FROM career_profiles WHERE career_code='CAREER_DATA_ENG'), (SELECT id FROM skills WHERE skill_code='SKILL_02'), 60.00, 0.90, 'supporting', 'Reusable pipeline interfaces and encapsulation.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000303', (SELECT id FROM career_profiles WHERE career_code='CAREER_DATA_ENG'), (SELECT id FROM skills WHERE skill_code='SKILL_03'), 70.00, 1.20, 'core', 'Efficient batch aggregation structures and hashing.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000304', (SELECT id FROM career_profiles WHERE career_code='CAREER_DATA_ENG'), (SELECT id FROM skills WHERE skill_code='SKILL_04'), 70.00, 1.15, 'core', 'Complexity awareness for large-scale data processing.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000305', (SELECT id FROM career_profiles WHERE career_code='CAREER_DATA_ENG'), (SELECT id FROM skills WHERE skill_code='SKILL_05'), 85.00, 1.60, 'critical', 'Window functions, CTEs, joins, aggregation, and indexing.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000306', (SELECT id FROM career_profiles WHERE career_code='CAREER_DATA_ENG'), (SELECT id FROM skills WHERE skill_code='SKILL_06'), 55.00, 0.80, 'supporting', 'Basic API ingestion and HTTP payload conventions.', 'Curated Project Reference Values'),
  -- Software Engineer — Core CS & Algorithms
  ('41000000-0000-4000-8000-000000000401', (SELECT id FROM career_profiles WHERE career_code='CAREER_CORE_SWE'), (SELECT id FROM skills WHERE skill_code='SKILL_01'), 75.00, 1.25, 'core', 'Clean algorithmic implementation and memory semantics.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000402', (SELECT id FROM career_profiles WHERE career_code='CAREER_CORE_SWE'), (SELECT id FROM skills WHERE skill_code='SKILL_02'), 80.00, 1.40, 'critical', 'SOLID principles, polymorphism, and design patterns.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000403', (SELECT id FROM career_profiles WHERE career_code='CAREER_CORE_SWE'), (SELECT id FROM skills WHERE skill_code='SKILL_03'), 85.00, 1.55, 'critical', 'Trees, graphs, heaps, stacks, queues, and hash tables.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000404', (SELECT id FROM career_profiles WHERE career_code='CAREER_CORE_SWE'), (SELECT id FROM skills WHERE skill_code='SKILL_04'), 85.00, 1.55, 'critical', 'Dynamic programming, greedy, recursion, and Big-O bounds.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000405', (SELECT id FROM career_profiles WHERE career_code='CAREER_CORE_SWE'), (SELECT id FROM skills WHERE skill_code='SKILL_05'), 65.00, 1.00, 'core', 'Relational modeling and standard query composition.', 'Curated Project Reference Values'),
  ('41000000-0000-4000-8000-000000000406', (SELECT id FROM career_profiles WHERE career_code='CAREER_CORE_SWE'), (SELECT id FROM skills WHERE skill_code='SKILL_06'), 60.00, 0.90, 'supporting', 'Foundational HTTP/REST and client-server concepts.', 'Curated Project Reference Values')
ON CONFLICT (career_profile_id, skill_id) DO NOTHING;

-- ==============================================================================
-- 5. ALGORITHM LEARNING CATEGORIES (STRICTLY SKILL_03 & SKILL_04)
-- ==============================================================================

INSERT INTO learning_categories (id, category_code, name, skill_id, description, display_order, is_active) VALUES
  ('50000000-0000-4000-8000-000000000001', 'DATA_STRUCTURES', 'Data Structures', (SELECT id FROM skills WHERE skill_code='SKILL_03'), 'Foundational memory layouts, linear and hierarchical containers, hashing, and graph representations.', 1, 1),
  ('50000000-0000-4000-8000-000000000002', 'ALGORITHMS', 'Algorithms', (SELECT id FROM skills WHERE skill_code='SKILL_04'), 'Systematic problem-solving paradigms, asymptotic analysis, searching, sorting, traversal, and optimization.', 2, 1)
ON CONFLICT (category_code) DO UPDATE SET
  name = excluded.name,
  skill_id = excluded.skill_id,
  description = excluded.description,
  display_order = excluded.display_order;

-- ==============================================================================
-- 6. ALGORITHM LEARNING TOPICS (21 PUBLISHED TOPICS) & 13-SECTION LESSONS
-- ==============================================================================

-- Topic 1: ds-arrays
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'ds-arrays', 'Arrays & Dynamic Arrays', 'Contiguous indexed memory blocks, amortized dynamic resizing, prefix sums, and in-place element transformations.', 'beginner', 25, 1, 'published', 2, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000001', '51000000-0000-4000-8000-000000000001',
  'Arrays store elements in contiguous memory locations indexed from 0, enabling constant-time O(1) random access via pointer offset arithmetic.',
  '["Compute memory offset and explain O(1) random access","Contrast fixed arrays with Python dynamic lists and amortized O(1) append","Identify O(N) cost of middle insertions and deletions","Apply prefix sum arrays for O(1) range queries"]',
  'Because element i sits at base_address + i * element_size, reading or overwriting arr[i] performs a single address calculation regardless of array length. Python list stores contiguous object references and doubles/scales capacity geometrically when full.',
  'Dynamic arrays allocate a buffer with capacity >= length. Appending writes at index length while spare capacity remains; when full, a larger buffer is allocated, existing references are copied, and the old buffer is freed.',
  '[{"step_number":1,"title":"Allocate Contiguous Buffer","detail":"Reserve capacity C elements sequentially in memory."},{"step_number":2,"title":"Direct Index Access","detail":"Compute address = base + index * stride for O(1) reads/writes."},{"step_number":3,"title":"Resize on Overflow","detail":"Allocate ~1.5x–2x larger block and copy N items in O(N) time, yielding amortized O(1) per append."},{"step_number":4,"title":"Shift on Middle Edit","detail":"Inserting or deleting at index k shifts N-k elements to preserve contiguity."}]',
  replace('FUNCTION prefix_sums(arr):\n  prefix <- array of size length(arr) + 1 filled with 0\n  FOR i FROM 0 TO length(arr) - 1:\n    prefix[i + 1] <- prefix[i] + arr[i]\n  RETURN prefix\n\nFUNCTION range_sum(prefix, left, right):\n  RETURN prefix[right + 1] - prefix[left]', '\n', char(10)),
  replace('def build_prefix_sums(nums: list[int]) -> list[int]:\n    prefix = [0] * (len(nums) + 1)\n    for i, val in enumerate(nums):\n        prefix[i + 1] = prefix[i] + val\n    return prefix\n\ndef range_sum(prefix: list[int], left: int, right: int) -> int:\n    return prefix[right + 1] - prefix[left]\n\narr = [3, 1, 4, 1, 5]\nprefix = build_prefix_sums(arr)\nprint(range_sum(prefix, 1, 3))  # 1 + 4 + 1 = 6', '\n', char(10)),
  '{"title":"Range Sum Query with Prefix Sums","input":"nums = [3, 1, 4, 1, 5], query (left=1, right=3)","expected_output":"6","walkthrough":"prefix = [0, 3, 4, 8, 9, 14]. Sum of indices 1..3 is prefix[4] - prefix[1] = 9 - 3 = 6."}',
  '{"best":"O(1) access/append","average":"O(1) access & amortized O(1) append; O(N) insert/delete at arbitrary index","worst":"O(N) single append when resizing buffer or inserting at index 0","notes":"Prefix-sum precomputation takes O(N) build time and O(1) per subarray sum query."}',
  '{"auxiliary":"O(1) in-place operations; O(N) for auxiliary prefix array","total":"O(N) elements stored in contiguous memory","notes":"Python lists store pointers (8 bytes on 64-bit) plus mild overallocation headroom."}',
  '["Assuming list.insert(0, x) or list.pop(0) is O(1) — both shift all N elements in O(N)","Off-by-one indexing errors in inclusive range prefix[right + 1] - prefix[left]","Mutating a list while iterating forward over indices"]',
  '["Contiguous storage improves CPU cache locality compared to pointer-based structures.","Use collections.deque instead of list when frequent O(1) head pops are needed."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 2: ds-strings
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'ds-strings', 'Strings & Immutability', 'Character sequences, encoding, immutability trade-offs in Python, and linear-time string building.', 'beginner', 20, 2, 'published', 2, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000002', '51000000-0000-4000-8000-000000000002',
  'Strings represent ordered sequences of characters. Understanding whether strings are immutable (as in Python) prevents hidden quadratic O(N^2) concatenation loops.',
  '["Explain Python string immutability and memory implications","Avoid O(N^2) repeated string concatenation using join()","Trace slicing, frequency counting, and palindrome checks"]',
  'In Python, str is an immutable sequence of Unicode code points. Any operation like s = s + ch allocates a brand-new string copying every existing character.',
  'Collecting fragments in a list and calling "".join(parts) computes total length once and copies each character once in O(N) total time.',
  '[{"step_number":1,"title":"Initialize Buffer List","detail":"Create an empty Python list to hold character pieces."},{"step_number":2,"title":"Append in O(1) Amortized","detail":"Append valid characters or substrings into the list."},{"step_number":3,"title":"Single Linear Allocation","detail":"Join fragments once using \"\".join(buffer) in O(N) time."}]',
  replace('FUNCTION clean_alnum_lower(s):\n  buf <- empty list\n  FOR each ch IN s:\n    IF ch is alphanumeric:\n      APPEND lowercase(ch) TO buf\n  RETURN JOIN(buf, "")', '\n', char(10)),
  replace('def normalize_string(s: str) -> str:\n    buf = [ch.lower() for ch in s if ch.isalnum()]\n    return "".join(buf)\n\nprint(normalize_string("A man, a plan!"))', '\n', char(10)),
  '{"title":"Alphanumeric Normalization","input":"\"A man, a plan!\"","expected_output":"\"amanaplan\"","walkthrough":"Filters punctuation and spaces in a single O(N) pass and allocates the result string once."}',
  '{"best":"O(1) character index lookup","average":"O(N) traversal, slice of length K is O(K), join is O(N)","worst":"O(N^2) if concatenating strings inside a loop with +=","notes":"Substring search with naive matching is O(N*M) worst case; KMP achieves O(N+M)."}',
  '{"auxiliary":"O(N) for new immutable string output","total":"O(N) character storage","notes":"Because strings are immutable, in-place character swaps require converting to a list[str] first."}',
  '["Building long strings with result += ch inside loops causing O(N^2) runtime","Assuming slicing s[a:b] is O(1) reference sharing — in Python it copies K characters in O(K)"]',
  '["Fixed-size frequency arrays (length 26 or 128) or dictionaries enable O(N) anagram checks."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 3: ds-linked-lists
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'ds-linked-lists', 'Linked Lists (Singly & Doubly)', 'Node-pointer structures supporting O(1) known-position insertion/deletion, sentinel dummy nodes, and cycle detection.', 'beginner', 30, 3, 'published', 2, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000003', '51000000-0000-4000-8000-000000000003',
  'Linked lists chain dynamically allocated nodes via next (and optionally prev) pointers, trading O(1) indexed lookup for O(1) pointer rewiring.',
  '["Represent singly and doubly linked nodes in Python","Use dummy head sentinels to eliminate edge-case head bugs","Implement in-place reversal and Floyd fast/slow pointer patterns"]',
  'Each node stores a value and reference(s) to adjacent nodes. Unlike arrays, nodes need not sit next to each other in RAM.',
  'Traversal begins at head and follows node.next until None. Reversal updates node.next pointers iteratively using prev, curr, and nxt references.',
  '[{"step_number":1,"title":"Save Next Pointer","detail":"Store nxt = curr.next before breaking the link."},{"step_number":2,"title":"Reverse Pointer","detail":"Point curr.next = prev."},{"step_number":3,"title":"Advance Cursors","detail":"Move prev = curr and curr = nxt until curr is None."}]',
  replace('FUNCTION reverse_list(head):\n  prev <- NULL\n  curr <- head\n  WHILE curr != NULL:\n    nxt <- curr.next\n    curr.next <- prev\n    prev <- curr\n    curr <- nxt\n  RETURN prev', '\n', char(10)),
  replace('class ListNode:\n    def __init__(self, val: int, next=None):\n        self.val = val\n        self.next = next\n\ndef reverse_list(head: ListNode | None) -> ListNode | None:\n    prev = None\n    curr = head\n    while curr is not None:\n        nxt = curr.next\n        curr.next = prev\n        prev = curr\n        curr = nxt\n    return prev', '\n', char(10)),
  '{"title":"In-Place Singly Linked List Reversal","input":"1 -> 2 -> 3 -> None","expected_output":"3 -> 2 -> 1 -> None","walkthrough":"Step 1: 1->None; Step 2: 2->1->None; Step 3: 3->2->1->None; return prev (3)."}',
  '{"best":"O(1) insert/delete at head (or given node pointer)","average":"O(N) search by value or k-th index lookup","worst":"O(N) traversal/reversal","notes":"Doubly linked lists allow O(1) deletion when given the node reference directly."}',
  '{"auxiliary":"O(1) iterative reversal","total":"O(N) nodes + pointer overhead per node","notes":"Recursive reversal consumes O(N) call-stack space."}',
  '["Losing reference to the remainder of the list by overwriting curr.next before saving nxt","Dereferencing None when advancing fast = fast.next.next without checking fast and fast.next"]',
  '["Always consider a dummy sentinel node when the head itself may be deleted or replaced."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 4: ds-stacks
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000004', '50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'ds-stacks', 'Stacks & Monotonic Stacks', 'Last-In-First-Out (LIFO) discipline for expression parsing, function call frames, and next-greater-element scans.', 'beginner', 25, 4, 'published', 2, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000004', '51000000-0000-4000-8000-000000000004',
  'A stack restricts insertions (push) and removals (pop) to a single top end, enforcing Last-In-First-Out (LIFO) ordering.',
  '["Implement LIFO push/pop/peek in O(1) time","Validate balanced parentheses and expression nesting","Apply monotonic stacks for next-greater-element in O(N)"]',
  'Stacks model nested state: the most recently opened scope or deferred item is the first one resolved.',
  'Using Python list.append() and list.pop() operates at the end of the dynamic array in amortized O(1) time.',
  '[{"step_number":1,"title":"Push Opening Tokens","detail":"Push opening brackets onto stack as encountered."},{"step_number":2,"title":"Match Closing Tokens","detail":"When a closing bracket appears, pop and verify the matching opener."},{"step_number":3,"title":"Verify Empty End","detail":"Input is balanced iff no mismatch occurred and stack is empty at end."}]',
  replace('FUNCTION is_balanced(s):\n  stack <- empty stack\n  pairs <- {")":"(", "]":"[", "}":"{"}\n  FOR ch IN s:\n    IF ch in opening_set: PUSH(stack, ch)\n    ELSE IF stack is empty OR POP(stack) != pairs[ch]: RETURN FALSE\n  RETURN stack is empty', '\n', char(10)),
  replace('def is_valid_parentheses(s: str) -> bool:\n    pairs = {")": "(", "]": "[", "}": "{"}\n    stack: list[str] = []\n    for ch in s:\n        if ch in ("(", "[", "{"):\n            stack.append(ch)\n        elif ch in pairs:\n            if not stack or stack.pop() != pairs[ch]:\n                return False\n    return len(stack) == 0\n\nprint(is_valid_parentheses("{[()]}"))  # True', '\n', char(10)),
  '{"title":"Balanced Brackets Validation","input":"\"{[()]}\"","expected_output":"True","walkthrough":"Pushes {, [, (; matches ), ], } in reverse order; stack ends empty."}',
  '{"best":"O(1) push, pop, peek","average":"O(1) push/pop; O(N) full scan for balanced check or monotonic stack","worst":"O(1) amortized push on resize; O(N) total for monotonic passes","notes":"Each element in a monotonic stack is pushed once and popped at most once -> O(N) total."}',
  '{"auxiliary":"O(N) worst-case stack height","total":"O(N)","notes":"Recursion implicitly uses the OS/runtime call stack."}',
  '["Calling stack.pop() or stack[-1] without checking for an empty stack first","Returning True at loop end without checking len(stack) == 0 for unclosed openers"]',
  '["Any recursive DFS can be converted to an iterative algorithm using an explicit stack."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 5: ds-queues
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000005', '50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'ds-queues', 'Queues, Circular Buffers & Deques', 'First-In-First-Out (FIFO) buffers, circular indexing, double-ended queues, and BFS level-order scheduling.', 'beginner', 25, 5, 'published', 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000005', '51000000-0000-4000-8000-000000000005',
  'A queue enforces First-In-First-Out (FIFO) ordering: items added at the rear are processed in arrival order at the front.',
  '["Contrast FIFO queues with LIFO stacks","Explain why Python list.pop(0) is O(N) vs collections.deque.popleft() O(1)","Model fixed-capacity circular ring buffers using modulo arithmetic"]',
  'Circular buffers wrap head and tail pointers modulo capacity, avoiding shifting elements on dequeue.',
  'In Python, collections.deque uses a doubly linked list of fixed blocks, guaranteeing O(1) append and popleft.',
  '[{"step_number":1,"title":"Enqueue at Tail","detail":"Write element at tail index; advance tail = (tail + 1) % cap."},{"step_number":2,"title":"Dequeue from Head","detail":"Read element at head index; advance head = (head + 1) % cap."}]',
  replace('CLASS CircularQueue(cap):\n  buf <- array[cap], head <- 0, tail <- 0, size <- 0\n  METHOD enqueue(x):\n    IF size == cap: RETURN FALSE\n    buf[tail] <- x; tail <- (tail + 1) MOD cap; size <- size + 1', '\n', char(10)),
  replace('from collections import deque\n\nq: deque[str] = deque()\nq.append("task_1")\nq.append("task_2")\nprint(q.popleft())  # task_1\nprint(q.popleft())  # task_2', '\n', char(10)),
  '{"title":"FIFO Task Scheduling with deque","input":"enqueue(task_1), enqueue(task_2), dequeue(), dequeue()","expected_output":"task_1 then task_2","walkthrough":"popleft() removes the earliest enqueued item in O(1) time."}',
  '{"best":"O(1) enqueue and dequeue","average":"O(1) enqueue, dequeue, front peek","worst":"O(1) with deque/circular buffer (avoid O(N) list.pop(0))","notes":"Monotonic deques enable O(N) sliding window maximum."}',
  '{"auxiliary":"O(K) for capacity K buffer","total":"O(N) stored items","notes":"Circular arrays have zero per-node pointer overhead."}',
  '["Using list.pop(0) inside BFS loops, degrading graph traversal from O(V+E) to O(V^2)"]',
  '["BFS shortest path on unweighted graphs relies strictly on FIFO queue ordering."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 6: ds-hash-tables
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000006', '50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'ds-hash-tables', 'Hash Tables & Collision Resolution', 'Hash functions, buckets, separate chaining, open addressing, load factors, and amortized O(1) lookup.', 'intermediate', 30, 6, 'published', 2, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000006', '51000000-0000-4000-8000-000000000006',
  'Hash tables map arbitrary hashable keys to bucket indices via a deterministic hash function, delivering expected O(1) insert, search, and delete.',
  '["Explain hash function determinism and collision resolution strategies","Analyze load factor alpha = N / M and rehashing","Apply dictionaries/sets to eliminate nested O(N^2) lookups"]',
  'Because the key universe is vastly larger than table size M, distinct keys can map to the same slot (a collision). Separate chaining stores a linked list/bucket per slot; open addressing probes alternative slots.',
  'When load factor exceeds a threshold (e.g., 0.66–0.75), the table allocates a larger bucket array and rehashes existing keys.',
  '[{"step_number":1,"title":"Hash Key","detail":"idx = hash(key) % capacity."},{"step_number":2,"title":"Resolve Collision","detail":"Scan bucket chain or probe sequence until matching key or empty slot is found."},{"step_number":3,"title":"Rehash on Load Threshold","detail":"Grow capacity and redistribute items to maintain expected O(1) chains."}]',
  replace('FUNCTION two_sum(nums, target):\n  seen <- empty map\n  FOR i FROM 0 TO length(nums) - 1:\n    need <- target - nums[i]\n    IF need IN seen: RETURN [seen[need], i]\n    seen[nums[i]] <- i', '\n', char(10)),
  replace('def two_sum(nums: list[int], target: int) -> list[int]:\n    seen: dict[int, int] = {}\n    for idx, val in enumerate(nums):\n        complement = target - val\n        if complement in seen:\n            return [seen[complement], idx]\n        seen[val] = idx\n    return []\n\nprint(two_sum([2, 7, 11, 15], 9))  # [0, 1]', '\n', char(10)),
  '{"title":"Two Sum via Hash Map","input":"nums = [2, 7, 11, 15], target = 9","expected_output":"[0, 1]","walkthrough":"Stores {2: 0}. At idx=1 (val=7), complement 9-7=2 is found in seen in O(1), returning [0, 1]."}',
  '{"best":"O(1) lookup/insert/delete","average":"O(1) expected under uniform hashing and bounded load factor","worst":"O(N) if all keys collide into one bucket (pathological hash)","notes":"Python dict preserves insertion order and uses open addressing."}',
  '{"auxiliary":"O(N) for stored entries","total":"O(N) entries + empty load-factor headroom","notes":"Keys must be immutable/hashable (int, str, tuple of immutables — never list or dict)."}',
  '["Attempting to use mutable types like list as Python dict keys or set elements","Assuming worst-case O(1) without mentioning collision resolution or load factors"]',
  '["Python dict and set membership checks run in expected O(1), whereas `x in list` is O(N)."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 7: ds-trees
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000007', '50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'ds-trees', 'Trees & Binary Trees', 'Hierarchical acyclic structures, node depth vs height, full/complete/balanced trees, and structural recursion.', 'intermediate', 25, 7, 'published', 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000007', '51000000-0000-4000-8000-000000000007',
  'A tree is a connected acyclic graph with a designated root. Binary trees constrain each node to at most two children (left and right).',
  '["Define depth, height, leaf nodes, full vs complete binary trees","Express tree properties recursively across left and right subtrees"]',
  'Tree algorithms naturally decompose into solving for node.left and node.right and combining results with the root value.',
  'Base case handles None/empty subtree returning 0 (counting nodes). Recursive step combines left and right subtree results.',
  '[{"step_number":1,"title":"Handle Empty Subtree","detail":"Return 0 (node-count height) when node is None."},{"step_number":2,"title":"Recurse Left & Right","detail":"Compute lh = height(node.left) and rh = height(node.right)."},{"step_number":3,"title":"Combine","detail":"Return 1 + max(lh, rh)."}]',
  replace('FUNCTION height(node):\n  IF node == NULL: RETURN 0\n  RETURN 1 + MAX(height(node.left), height(node.right))', '\n', char(10)),
  replace('class TreeNode:\n    def __init__(self, val: int, left=None, right=None):\n        self.val = val\n        self.left = left\n        self.right = right\n\ndef max_depth(root: TreeNode | None) -> int:\n    if root is None:\n        return 0\n    return 1 + max(max_depth(root.left), max_depth(root.right))', '\n', char(10)),
  '{"title":"Maximum Depth of Binary Tree","input":"Root 10 with left child 5 (and leaf 2) and right child 15","expected_output":"3","walkthrough":"Leaf 2 returns 1 -> Node 5 returns 2 -> Root 10 returns 1 + max(2, 1) = 3."}',
  '{"best":"O(N) to visit all nodes for global properties","average":"O(N)","worst":"O(N)","notes":"Every node is visited once during structural recursion."}',
  '{"auxiliary":"O(H) recursion call stack (O(log N) balanced, O(N) skewed)","total":"O(N) tree nodes","notes":"Skewed chains behave like linked lists with O(N) height."}',
  '["Confusing edge-based height (empty = -1, single node = 0) with node-count depth (empty = 0, single node = 1)"]',
  '["A binary tree with N nodes always has exactly N - 1 edges and N + 1 null child pointers."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 8: ds-bst
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000008', '50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'ds-bst', 'Binary Search Trees (BST)', 'Ordered binary trees satisfying left < node < right, enabling O(H) search/insert/delete and sorted inorder traversal.', 'intermediate', 30, 8, 'published', 2, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000008', '51000000-0000-4000-8000-000000000008',
  'A Binary Search Tree maintains the invariant that every key in the left subtree is strictly smaller than the node key, and every key in the right subtree is larger.',
  '["Verify the global BST ordering invariant (not just immediate children)","Trace O(H) search and insertion","Explain why inorder traversal yields sorted keys and why skewed trees degrade to O(N)"]',
  'Comparing target with node.val eliminates either the entire left or right subtree at each step, analogous to binary search.',
  'When inserting, descend left or right until hitting a None child slot and attach the new node there.',
  '[{"step_number":1,"title":"Compare Key","detail":"If target == node.val, found; if target < node.val go left, else go right."},{"step_number":2,"title":"Validate Global Bounds","detail":"Pass (low, high) range down recursion so grandchildren cannot violate ancestor constraints."}]',
  replace('FUNCTION search_bst(node, target):\n  WHILE node != NULL:\n    IF target == node.val: RETURN node\n    IF target < node.val: node <- node.left\n    ELSE: node <- node.right\n  RETURN NULL', '\n', char(10)),
  replace('def is_valid_bst(node, low=float("-inf"), high=float("inf")) -> bool:\n    if node is None:\n        return True\n    if not (low < node.val < high):\n        return False\n    return is_valid_bst(node.left, low, node.val) and is_valid_bst(node.right, node.val, high)', '\n', char(10)),
  '{"title":"BST Validation with Range Bounds","input":"Root=10, Left=5 (Right=12), Right=15","expected_output":"False","walkthrough":"Node 12 is right child of 5, which is valid locally (12 > 5), but violates ancestor 10 (must be < 10)."}',
  '{"best":"O(1) target at root","average":"O(log N) search/insert/delete on balanced BST","worst":"O(N) on unbalanced/skewed BST (e.g., inserting sorted input)","notes":"Self-balancing trees (AVL, Red-Black) guarantee H = O(log N) worst case."}',
  '{"auxiliary":"O(1) iterative search; O(H) recursive validation/search","total":"O(N)","notes":"Iterative search saves stack frames."}',
  '["Checking only node.left.val < node.val < node.right.val without passing ancestor (low, high) bounds"]',
  '["Inorder traversal of a valid BST always visits elements in strictly non-decreasing order."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 9: ds-heaps
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000009', '50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'ds-heaps', 'Heaps & Priority Queues', 'Array-backed complete binary trees enforcing min/max heap-order invariants for O(log N) priority extraction and O(N) heapify.', 'intermediate', 30, 9, 'published', 2, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000009', '51000000-0000-4000-8000-000000000009',
  'A binary heap is a complete binary tree stored compactly in an array where every parent is <= its children (min-heap) or >= its children (max-heap).',
  '["Map parent and child indices in a 0-indexed array","Trace sift-up (push) and sift-down (pop) in O(log N)","Use Python heapq for Top-K and priority scheduling problems"]',
  'For index i: left child is 2*i + 1, right child is 2*i + 2, and parent is (i - 1) // 2. No explicit node pointers are required.',
  'Pushing appends at the end and sifts up; popping swaps root with the last element, pops the end, and sifts down. Building a heap bottom-up takes O(N) time.',
  '[{"step_number":1,"title":"Push & Sift Up","detail":"Append element at end; swap with parent while heap property is violated."},{"step_number":2,"title":"Pop Root & Sift Down","detail":"Move last element to index 0; swap downward with smaller child (min-heap) until restored."}]',
  replace('FUNCTION k_largest_min_heap(nums, k):\n  heap <- empty min-heap\n  FOR x IN nums:\n    PUSH(heap, x)\n    IF size(heap) > k: POP_MIN(heap)\n  RETURN TOP(heap)', '\n', char(10)),
  replace('import heapq\n\ndef kth_largest(nums: list[int], k: int) -> int:\n    min_heap: list[int] = []\n    for x in nums:\n        heapq.heappush(min_heap, x)\n        if len(min_heap) > k:\n            heapq.heappop(min_heap)\n    return min_heap[0]\n\nprint(kth_largest([3, 2, 1, 5, 6, 4], 2))  # 5', '\n', char(10)),
  '{"title":"K-th Largest Element with Size-K Min-Heap","input":"nums = [3, 2, 1, 5, 6, 4], k = 2","expected_output":"5","walkthrough":"Min-heap keeps the top 2 largest elements [5, 6]; heap root is 5."}',
  '{"best":"O(1) peek min/max; O(N) Floyd bottom-up heapify","average":"O(log N) push and pop; O(N log K) for Top-K streaming","worst":"O(log N) push/pop; O(N log N) heapsort","notes":"Bottom-up build_heap is O(N), NOT O(N log N)."}',
  '{"auxiliary":"O(K) for size-K Top-K heap; O(1) in-place heapify","total":"O(N) array storage","notes":"Python heapq implements a min-heap; negate values for max-heap."}',
  '["Assuming a min-heap is fully sorted — only the parent <= child invariant holds, not sibling ordering","Assuming Python heapq is a max-heap"]',
  '["Maintaining a min-heap of size K solves Top-K Largest in O(N log K) time and O(K) space."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 10: ds-graphs
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000010', '50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'ds-graphs', 'Graphs & Representations', 'Vertices and edges modeled via adjacency lists vs adjacency matrices, directed/undirected and weighted topologies.', 'intermediate', 25, 10, 'published', 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000010', '51000000-0000-4000-8000-000000000010',
  'Graphs generalize trees by allowing arbitrary connections (edges) between vertices, including cycles, disconnected components, and edge weights.',
  '["Compare adjacency list O(V+E) space vs adjacency matrix O(V^2) space","Represent directed, undirected, and weighted graphs cleanly in Python","Choose the optimal representation for sparse vs dense graphs"]',
  'Sparse graphs (E << V^2) should use adjacency lists (dict[node, list[neighbor]]) so iterating neighbors visits only actual edges.',
  'An undirected edge (u, v) adds v to adj[u] and u to adj[v]; a directed edge adds only v to adj[u].',
  '[{"step_number":1,"title":"Initialize Adjacency Map","detail":"Create empty neighbor lists for each vertex."},{"step_number":2,"title":"Insert Edges","detail":"Append target (and weight if weighted) for each edge pair."}]',
  replace('FUNCTION build_undirected_graph(n, edges):\n  adj <- map of i -> empty list for i in 0..n-1\n  FOR (u, v) IN edges:\n    APPEND v TO adj[u]\n    APPEND u TO adj[v]\n  RETURN adj', '\n', char(10)),
  replace('from collections import defaultdict\n\ndef build_adj_list(edges: list[tuple[int, int]], directed: bool = False):\n    adj: dict[int, list[int]] = defaultdict(list)\n    for u, v in edges:\n        adj[u].append(v)\n        if not directed:\n            adj[v].append(u)\n    return adj', '\n', char(10)),
  '{"title":"Building an Undirected Adjacency List","input":"edges = [(0, 1), (0, 2), (1, 2)]","expected_output":"{0: [1, 2], 1: [0, 2], 2: [0, 1]}","walkthrough":"Each edge registers both endpoints symmetrically."}',
  '{"best":"O(1) edge check in adjacency matrix","average":"O(V + E) graph build and neighbor scan in adjacency list","worst":"O(V^2) matrix scan even when graph is sparse","notes":"Adjacency lists are preferred for nearly all interview and real-world sparse networks."}',
  '{"auxiliary":"O(V + E) for adjacency list; O(V^2) for adjacency matrix","total":"O(V + E)","notes":"Keep a visited set of size O(V) when traversing graphs with cycles."}',
  '["Forgetting a visited set during traversal, causing infinite loops on cyclic graphs"]',
  '["Isolated vertices with degree 0 still exist in V; initialize all vertices 0..n-1 explicitly."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 11: algo-searching
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000011', '50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'algo-searching', 'Searching (Linear & Binary Search)', 'Linear scans, classic binary search over sorted arrays, lower/upper bounds, and binary search on answer space.', 'beginner', 25, 11, 'published', 2, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000011', '51000000-0000-4000-8000-000000000011',
  'Binary search locates a target or monotonic decision boundary in O(log N) time by halving the candidate search interval on every comparison.',
  '["Contrast O(N) linear search with O(log N) binary search preconditions","Avoid infinite loops and off-by-one midpoint errors","Implement lower_bound (first index >= target)"]',
  'Whenever a predicate P(x) is monotonic (false...false, true...true), binary search finds the first true index in ceil(log2 N) steps.',
  'Maintain inclusive bounds [left, right]. Compute mid = left + (right - left) // 2. Shrink left = mid + 1 or right = mid - 1 based on comparison.',
  '[{"step_number":1,"title":"Initialize Bounds","detail":"Set left = 0 and right = len(nums) - 1."},{"step_number":2,"title":"Check Midpoint","detail":"Compare nums[mid] against target."},{"step_number":3,"title":"Halve Search Space","detail":"Discard the half guaranteed not to contain target until left > right."}]',
  replace('FUNCTION binary_search(nums, target):\n  left <- 0, right <- length(nums) - 1\n  WHILE left <= right:\n    mid <- left + (right - left) DIV 2\n    IF nums[mid] == target: RETURN mid\n    IF nums[mid] < target: left <- mid + 1\n    ELSE: right <- mid - 1\n  RETURN -1', '\n', char(10)),
  replace('def binary_search(nums: list[int], target: int) -> int:\n    left, right = 0, len(nums) - 1\n    while left <= right:\n        mid = left + (right - left) // 2\n        if nums[mid] == target:\n            return mid\n        if nums[mid] < target:\n            left = mid + 1\n        else:\n            right = mid - 1\n    return -1\n\nprint(binary_search([2, 5, 8, 12, 16, 23], 12))  # 3', '\n', char(10)),
  '{"title":"Binary Search Trace","input":"nums = [2, 5, 8, 12, 16, 23], target = 12","expected_output":"3","walkthrough":"mid=2 (val 8 < 12) -> left=3; mid=4 (val 16 > 12) -> right=3; mid=3 (val 12 == 12) -> returns 3."}',
  '{"best":"O(1) target sits at initial midpoint","average":"O(log N)","worst":"O(log N) target missing or at leaf boundary","notes":"Linear search is O(1) best, O(N) average/worst, requiring no sorted precondition."}',
  '{"auxiliary":"O(1) iterative binary search","total":"O(1) extra memory","notes":"Recursive binary search uses O(log N) call-stack frames."}',
  '["Using binary search on an unsorted array","Updating left = mid instead of mid + 1 when while left <= right, causing an infinite loop"]',
  '["Binary search applies not just to arrays, but to any monotonic feasibility check f(k) on integer ranges."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 12: algo-sorting
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000012', '50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'algo-sorting', 'Sorting (Merge Sort & Quick Sort)', 'Comparison sorting mechanics, stability, Merge Sort worst-case O(N log N), and Quick Sort partitioning trade-offs.', 'intermediate', 35, 12, 'published', 2, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000012', '51000000-0000-4000-8000-000000000012',
  'Sorting arranges items into a total order, unlocking binary search, duplicate detection, and greedy scheduling.',
  '["Compare Merge Sort vs Quick Sort on worst-case time, space, and stability","Trace two-way merge and Lomuto/Hoare partition","State the Omega(N log N) lower bound for comparison sorting"]',
  'Merge Sort splits the array recursively in half and merges sorted halves in O(N). Quick Sort picks a pivot, partitions smaller items left and larger items right, and recurses.',
  'Merge Sort guarantees O(N log N) worst-case time at the cost of O(N) auxiliary buffer space. Quick Sort runs in-place O(log N) average stack space but degrades to O(N^2) on bad pivots unless randomized.',
  '[{"step_number":1,"title":"Base Case","detail":"Arrays of length <= 1 are trivially sorted."},{"step_number":2,"title":"Divide at Midpoint","detail":"Split array into left and right halves."},{"step_number":3,"title":"Conquer & Merge","detail":"Recursively sort halves, then merge with two pointers comparing front elements."}]',
  replace('FUNCTION merge_sort(arr):\n  IF length(arr) <= 1: RETURN arr\n  mid <- length(arr) DIV 2\n  left <- merge_sort(arr[0..mid])\n  right <- merge_sort(arr[mid..end])\n  RETURN merge(left, right)', '\n', char(10)),
  replace('def merge_sort(nums: list[int]) -> list[int]:\n    if len(nums) <= 1:\n        return nums\n    mid = len(nums) // 2\n    left = merge_sort(nums[:mid])\n    right = merge_sort(nums[mid:])\n    merged: list[int] = []\n    i = j = 0\n    while i < len(left) and j < len(right):\n        if left[i] <= right[j]:\n            merged.append(left[i]); i += 1\n        else:\n            merged.append(right[j]); j += 1\n    merged.extend(left[i:])\n    merged.extend(right[j:])\n    return merged', '\n', char(10)),
  '{"title":"Merge Sort Trace","input":"[38, 27, 43, 3]","expected_output":"[3, 27, 38, 43]","walkthrough":"Splits into [38,27] and [43,3], sorts to [27,38] and [3,43], then merges into [3,27,38,43]."}',
  '{"best":"O(N log N) Merge Sort; O(N log N) Quick Sort","average":"O(N log N) for both Merge Sort and Quick Sort","worst":"O(N log N) Merge Sort (guaranteed); O(N^2) Quick Sort (degenerate pivots)","notes":"Python Timsort (sorted / .sort) is O(N) best on nearly-sorted data and O(N log N) worst case."}',
  '{"auxiliary":"O(N) Merge Sort; O(log N) avg / O(N) worst call stack for in-place Quick Sort","total":"O(N)","notes":"Using <= in left[i] <= right[j] preserves stability."}',
  '["Using < instead of <= during merge, breaking stability for equal keys","Picking fixed first/last element as Quick Sort pivot on already-sorted input (triggers O(N^2))"]',
  '["No comparison-based sort can beat Omega(N log N) in the worst case."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 13: algo-recursion
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000013', '50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'algo-recursion', 'Recursion & Recurrence Relations', 'Base cases, recursive decomposition, call-stack frames, and recurrence tree / Master Theorem intuition.', 'beginner', 25, 13, 'published', 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000013', '51000000-0000-4000-8000-000000000013',
  'Recursion solves a problem by reducing it to smaller self-similar subproblems until reaching an explicit base case.',
  '["Identify mandatory base cases and shrinking subproblem steps","Trace recursion trees and active call-stack depth","Recognize overlapping subproblems that cause exponential blowup"]',
  'Every recursive call pushes a stack frame holding parameters, local variables, and return address. Without a base case or guaranteed progress toward it, RecursionError occurs.',
  'Compute binary exponentiation power(x, n) in O(log N) steps by squaring half-powers instead of N multiplications.',
  '[{"step_number":1,"title":"Base Case","detail":"If n == 0 return 1."},{"step_number":2,"title":"Half Subproblem","detail":"half = fast_pow(x, n // 2)."},{"step_number":3,"title":"Combine","detail":"Return half * half if n even, else x * half * half."}]',
  replace('FUNCTION fast_pow(x, n):\n  IF n == 0: RETURN 1\n  half <- fast_pow(x, n DIV 2)\n  IF n MOD 2 == 0: RETURN half * half\n  RETURN x * half * half', '\n', char(10)),
  replace('def fast_pow(base: float, exp: int) -> float:\n    if exp == 0:\n        return 1.0\n    if exp < 0:\n        return 1.0 / fast_pow(base, -exp)\n    half = fast_pow(base, exp // 2)\n    return half * half if exp % 2 == 0 else base * half * half\n\nprint(fast_pow(2, 10))  # 1024.0', '\n', char(10)),
  '{"title":"Fast Exponentiation","input":"base = 2, exp = 10","expected_output":"1024.0","walkthrough":"fast_pow(2,10) -> fast_pow(2,5) -> fast_pow(2,2) -> fast_pow(2,1) -> 1; only 4 recursive calls."}',
  '{"best":"O(1) when exp == 0","average":"O(log N) recursive calls","worst":"O(log N)","notes":"Naive fib(n) without memoization is O(2^n) due to overlapping calls."}',
  '{"auxiliary":"O(log N) stack frames for binary recursion","total":"O(log N)","notes":"Python default recursion limit is ~1000 frames."}',
  '["Calling fast_pow(base, exp // 2) * fast_pow(base, exp // 2) twice, turning O(log N) into O(N)"]',
  '["Always store intermediate recursive results when reused in the same expression."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 14: algo-two-pointers
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000014', '50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'algo-two-pointers', 'Two Pointers Technique', 'Converging opposite-end cursors and same-direction fast/slow pointers reducing O(N^2) pairs to linear O(N).', 'beginner', 20, 14, 'published', 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000014', '51000000-0000-4000-8000-000000000014',
  'The two-pointers pattern maintains two indices moving monotonically across a sequence so each element is visited at most a constant number of times.',
  '["Apply converging left/right pointers on sorted sequences","Apply same-direction read/write pointers for in-place filtering"]',
  'When an array is sorted, if arr[left] + arr[right] < target, moving left rightward is the only way to increase the sum; moving right leftward decreases it.',
  'Both pointers move monotonically inward until left >= right in at most N steps.',
  '[{"step_number":1,"title":"Initialize Opposite Ends","detail":"left = 0, right = n - 1."},{"step_number":2,"title":"Adjust Monotonically","detail":"If sum < target increment left; if sum > target decrement right."}]',
  replace('FUNCTION sorted_two_sum(nums, target):\n  l <- 0, r <- length(nums) - 1\n  WHILE l < r:\n    s <- nums[l] + nums[r]\n    IF s == target: RETURN [l, r]\n    IF s < target: l <- l + 1 ELSE r <- r - 1', '\n', char(10)),
  replace('def remove_duplicates_sorted(nums: list[int]) -> int:\n    if not nums:\n        return 0\n    write = 1\n    for read in range(1, len(nums)):\n        if nums[read] != nums[read - 1]:\n            nums[write] = nums[read]\n            write += 1\n    return write', '\n', char(10)),
  '{"title":"In-Place Deduplication of Sorted Array","input":"[1, 1, 2, 2, 3]","expected_output":"3 (array prefix becomes [1, 2, 3])","walkthrough":"write pointer advances only when read encounters a strictly new value."}',
  '{"best":"O(1) or O(N)","average":"O(N)","worst":"O(N)","notes":"Requires sorted input for opposite-end sum elimination."}',
  '{"auxiliary":"O(1)","total":"O(1) extra space","notes":"Modifies array in place when deduplicating."}',
  '["Applying opposite-end sum pointers on an unsorted array without sorting first"]',
  '["Two pointers achieves O(1) space whereas hash-map Two Sum trades O(N) space for unsorted inputs."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 15: algo-sliding-window
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000015', '50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'algo-sliding-window', 'Sliding Window', 'Fixed-size and variable-size contiguous subarray/substring optimization in O(N) time.', 'intermediate', 25, 15, 'published', 2, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000015', '51000000-0000-4000-8000-000000000015',
  'Sliding window maintains incremental state over a contiguous range [left..right], avoiding recomputing the window from scratch on every shift.',
  '["Contrast fixed-length and variable-length shrink/expand windows","Maintain incremental window invariants (sum, distinct count)","Identify when negative numbers break monotonic shrinking"]',
  'Expand right to include new elements; while a window constraint is violated (or satisfied for minimum length), shrink left incrementally.',
  'Because left and right each advance at most N times without moving backward, total work is O(N).',
  '[{"step_number":1,"title":"Expand Right","detail":"Add nums[right] to window state."},{"step_number":2,"title":"Restore Invariant","detail":"While window exceeds constraint, subtract nums[left] and increment left."},{"step_number":3,"title":"Update Best Answer","detail":"Record max/min valid window length."}]',
  replace('FUNCTION longest_unique_substring(s):\n  last_seen <- empty map; left <- 0; best <- 0\n  FOR right FROM 0 TO length(s) - 1:\n    IF s[right] in last_seen AND last_seen[s[right]] >= left:\n      left <- last_seen[s[right]] + 1\n    last_seen[s[right]] <- right\n    best <- MAX(best, right - left + 1)\n  RETURN best', '\n', char(10)),
  replace('def max_sum_subarray_k(nums: list[int], k: int) -> int:\n    if k <= 0 or k > len(nums):\n        return 0\n    window_sum = sum(nums[:k])\n    best = window_sum\n    for right in range(k, len(nums)):\n        window_sum += nums[right] - nums[right - k]\n        if window_sum > best:\n            best = window_sum\n    return best', '\n', char(10)),
  '{"title":"Max Sum Subarray of Fixed Size K","input":"nums = [2, 1, 5, 1, 3, 2], k = 3","expected_output":"9","walkthrough":"Windows: [2,1,5]=8, [1,5,1]=7, [5,1,3]=9, [1,3,2]=6 -> max is 9."}',
  '{"best":"O(N)","average":"O(N)","worst":"O(N)","notes":"Both left and right pointers traverse the array once."}',
  '{"auxiliary":"O(1) for numeric window; O(min(N, Alphabet)) for character set tracking","total":"O(1) or O(K)","notes":"Negative numbers in variable-sum windows cannot use simple shrinking — use prefix sum + hashmap instead."}',
  '["Forgetting last_seen[ch] >= left when jumping left forward, allowing left to move backward!"]',
  '["Verify monotonicity before applying variable-size sliding window."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 16: algo-divide-conquer
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000016', '50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'algo-divide-conquer', 'Divide and Conquer', 'Breaking problems into independent subproblems, solving recursively, and combining results efficiently.', 'intermediate', 25, 16, 'published', 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000016', '51000000-0000-4000-8000-000000000016',
  'Divide and Conquer splits a problem into disjoint subproblems (unlike DP where subproblems overlap), solves them recursively, and merges the answers.',
  '["Distinguish Divide and Conquer from Dynamic Programming","Apply Master Theorem T(n) = aT(n/b) + f(n) intuition"]',
  'When subproblems are independent, memoization is unnecessary; efficiency comes from balanced problem splitting and fast combine steps.',
  'Example: Counting inversions or finding maximum subarray crossing sums divides [low..high] at mid.',
  '[{"step_number":1,"title":"Divide","detail":"Split input into independent halves."},{"step_number":2,"title":"Conquer","detail":"Solve left and right recursively."},{"step_number":3,"title":"Combine","detail":"Merge results across the split boundary."}]',
  replace('FUNCTION max_subarray_dnc(arr, l, r):\n  IF l == r: RETURN arr[l]\n  m <- (l + r) DIV 2\n  RETURN MAX(max_subarray_dnc(arr, l, m), max_subarray_dnc(arr, m+1, r), max_crossing(arr, l, m, r))', '\n', char(10)),
  replace('def count_inversions(nums: list[int]) -> tuple[list[int], int]:\n    if len(nums) <= 1:\n        return nums, 0\n    mid = len(nums) // 2\n    left, inv_l = count_inversions(nums[:mid])\n    right, inv_r = count_inversions(nums[mid:])\n    merged, inv_split = [], 0\n    i = j = 0\n    while i < len(left) and j < len(right):\n        if left[i] <= right[j]:\n            merged.append(left[i]); i += 1\n        else:\n            merged.append(right[j]); inv_split += len(left) - i; j += 1\n    merged.extend(left[i:]); merged.extend(right[j:])\n    return merged, inv_l + inv_r + inv_split', '\n', char(10)),
  '{"title":"Inversion Count via Merge Sort","input":"[2, 4, 1, 3, 5]","expected_output":"3","walkthrough":"Inversions are (2,1), (4,1), and (4,3) counted during the merge step in O(N log N)."}',
  '{"best":"O(N log N)","average":"O(N log N)","worst":"O(N log N) for balanced 2-way split with O(N) merge","notes":"T(N) = 2T(N/2) + O(N) solves to O(N log N)."}',
  '{"auxiliary":"O(N) merge buffers + O(log N) stack","total":"O(N)","notes":"Independent subproblems mean zero memoization table needed."}',
  '["Applying Divide and Conquer to overlapping subproblems like Fibonacci without memoization"]',
  '["Notice Kadane algorithm solves maximum subarray even faster in O(N), while D&C generalizes to inversion counting."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 17: algo-greedy
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000017', '50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'algo-greedy', 'Greedy Algorithms', 'Making locally optimal choices that yield global optima via exchange arguments (Interval Scheduling, Dijkstra, Fractional Knapsack).', 'intermediate', 30, 17, 'published', 2, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000017', '51000000-0000-4000-8000-000000000017',
  'A greedy algorithm constructs a solution step by step, always selecting the choice that looks best at the current moment without reconsidering earlier choices.',
  '["Identify greedy-choice property and optimal substructure","Contrast Fractional Knapsack (greedy works) vs 0/1 Knapsack (greedy fails -> needs DP)","Implement Interval Scheduling sorted by earliest finish time"]',
  'Greedy algorithms succeed only when a local choice never locks out a globally optimal completion (provable by an exchange argument).',
  'In interval scheduling, picking the interval that finishes earliest leaves maximum remaining time for future non-overlapping intervals.',
  '[{"step_number":1,"title":"Sort by Greedy Key","detail":"Sort intervals by ascending end time."},{"step_number":2,"title":"Greedily Select","detail":"Accept interval if start >= last_end; update last_end = end."}]',
  replace('FUNCTION max_non_overlapping(intervals):\n  SORT intervals BY end_time ASC\n  count <- 0; last_end <- -INFINITY\n  FOR (start, end) IN intervals:\n    IF start >= last_end:\n      count <- count + 1; last_end <- end\n  RETURN count', '\n', char(10)),
  replace('def max_non_overlapping_intervals(intervals: list[tuple[int, int]]) -> int:\n    sorted_iv = sorted(intervals, key=lambda x: x[1])\n    count = 0\n    last_end = float("-inf")\n    for start, end in sorted_iv:\n        if start >= last_end:\n            count += 1\n            last_end = end\n    return count\n\nprint(max_non_overlapping_intervals([(1, 4), (2, 3), (3, 5), (0, 6)]))  # 2', '\n', char(10)),
  '{"title":"Activity / Interval Scheduling","input":"[(1,4), (2,3), (3,5), (0,6)]","expected_output":"2","walkthrough":"Sorted by end: (2,3), (1,4), (3,5), (0,6). Picks (2,3), skips (1,4), picks (3,5) -> 2 intervals."}',
  '{"best":"O(N log N) dominated by sorting","average":"O(N log N)","worst":"O(N log N)","notes":"Once sorted, the greedy selection pass runs in O(N)."}',
  '{"auxiliary":"O(N) sorted copy (or O(1) if sorted in place)","total":"O(N)","notes":"Dijkstra greedy shortest paths uses O((V+E) log V) with a min-heap."}',
  '["Sorting intervals by start time or duration instead of earliest finish time (counterexample fails!)","Applying greedy coin change on arbitrary coin denominations or 0/1 knapsack"]',
  '["Always test your greedy hypothesis with a small counterexample before trusting it."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 18: algo-backtracking
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000018', '50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'algo-backtracking', 'Backtracking & Pruning', 'Systematic state-space DFS with choice, recursion, undo (backtrack), and constraint pruning for permutations, subsets, and N-Queens.', 'intermediate', 30, 18, 'published', 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000018', '51000000-0000-4000-8000-000000000018',
  'Backtracking explores a decision tree incrementally, abandoning ("pruning") partial paths as soon as they violate constraints.',
  '["Structure the choose-explore-unchoose recursive template","Generate subsets and permutations cleanly","Prune invalid branches early to reduce search space"]',
  'Because many combinatorial problems have exponential outputs (e.g., 2^N subsets, N! permutations), clean state cleanup on return lets a single mutable path list represent all states.',
  'Append candidate to path, recurse to next decision, then pop candidate from path so sibling branches start clean.',
  '[{"step_number":1,"title":"Record Valid Solution","detail":"If base condition met, append copy(path) to results."},{"step_number":2,"title":"Iterate Candidates","detail":"Skip invalid candidates (pruning)."},{"step_number":3,"title":"Choose, Recurse, Unchoose","detail":"path.append(c); backtrack(...); path.pop()."}]',
  replace('FUNCTION subsets(nums):\n  res <- []\n  FUNCTION dfs(i, path):\n    IF i == length(nums): APPEND copy(path) TO res; RETURN\n    dfs(i + 1, path)\n    APPEND nums[i] TO path; dfs(i + 1, path); POP path\n  dfs(0, []); RETURN res', '\n', char(10)),
  replace('def generate_subsets(nums: list[int]) -> list[list[int]]:\n    result: list[list[int]] = []\n    path: list[int] = []\n    def dfs(idx: int) -> None:\n        if idx == len(nums):\n            result.append(path.copy())\n            return\n        dfs(idx + 1)\n        path.append(nums[idx])\n        dfs(idx + 1)\n        path.pop()\n    dfs(0)\n    return result', '\n', char(10)),
  '{"title":"Power Set Generation","input":"nums = [1, 2]","expected_output":"[[], [2], [1], [1, 2]]","walkthrough":"Each index branches into exclude vs include, popping cleanly after recursion returns."}',
  '{"best":"O(N * 2^N) subsets; O(N * N!) permutations","average":"Exponential in N (problem-dependent with pruning)","worst":"O(N * 2^N) or O(N * N!)","notes":"Copying path of length up to N adds an O(N) factor per leaf."}',
  '{"auxiliary":"O(N) recursion stack + path buffer (excluding output list)","total":"O(N) working space","notes":"Output size itself is exponential."}',
  '["Appending path directly instead of path.copy(), resulting in identical mutated empty lists in result!"]',
  '["Using sets for O(1) column/diagonal conflict checks accelerates N-Queens pruning."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 19: algo-tree-traversal
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000019', '50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'algo-tree-traversal', 'Tree Traversal (DFS & Level-Order BFS)', 'Preorder, Inorder, Postorder depth-first traversals and queue-driven level-order breadth-first traversal.', 'beginner', 25, 19, 'published', 2, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000019', '51000000-0000-4000-8000-000000000019',
  'Tree traversal visits every node in a tree in a systematic order, forming the backbone of serialization, evaluation, and BST sorting.',
  '["Distinguish Preorder (N-L-R), Inorder (L-N-R), and Postorder (L-R-N)","Implement queue-based BFS level-by-level grouping","Select Postorder for bottom-up deletions/evaluations"]',
  'DFS dives along branches before backtracking; BFS visits all nodes at depth d before depth d+1 using a FIFO queue.',
  'In level-order traversal, record level_size = len(queue) at the start of each outer loop iteration to group nodes by depth.',
  '[{"step_number":1,"title":"Enqueue Root","detail":"Initialize deque([root]) if root is not None."},{"step_number":2,"title":"Process Current Level","detail":"Pop level_size nodes, recording values and enqueueing non-null children."}]',
  replace('FUNCTION level_order(root):\n  IF root == NULL: RETURN []\n  q <- deque([root]); res <- []\n  WHILE q not empty:\n    level <- []\n    FOR i FROM 1 TO size(q):\n      node <- popleft(q); APPEND node.val TO level\n      IF node.left: APPEND node.left TO q\n      IF node.right: APPEND node.right TO q\n    APPEND level TO res', '\n', char(10)),
  replace('from collections import deque\n\ndef level_order(root) -> list[list[int]]:\n    if root is None:\n        return []\n    q = deque([root])\n    levels: list[list[int]] = []\n    while q:\n        level_vals: list[int] = []\n        for _ in range(len(q)):\n            node = q.popleft()\n            level_vals.append(node.val)\n            if node.left: q.append(node.left)\n            if node.right: q.append(node.right)\n        levels.append(level_vals)\n    return levels', '\n', char(10)),
  '{"title":"Level-Order BFS","input":"Root 3 -> [9, 20], 20 -> [15, 7]","expected_output":"[[3], [9, 20], [15, 7]]","walkthrough":"Each while iteration snapshots len(q) to separate depths cleanly."}',
  '{"best":"O(N)","average":"O(N)","worst":"O(N)","notes":"Every node enters and leaves the stack or queue exactly once."}',
  '{"auxiliary":"O(H) DFS stack; O(W) BFS queue where W <= N/2 max tree width","total":"O(N)","notes":"BFS takes O(N) space on complete trees because the bottom level holds ~N/2 nodes."}',
  '["Not capturing len(q) before looping in BFS, mixing multiple tree levels together"]',
  '["Inorder yields sorted keys on a BST; Preorder helps reconstruct a tree when paired with Inorder."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 20: algo-graph-traversal
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000020', '50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'algo-graph-traversal', 'Graph Traversal (BFS, DFS & Topological Sort)', 'Linear O(V+E) exploration, shortest paths in unweighted graphs via BFS, cycle detection, and DAG ordering.', 'intermediate', 35, 20, 'published', 2, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000020', '51000000-0000-4000-8000-000000000020',
  'Graph traversal systematically explores reachable vertices from source nodes while guarding against cycles via visited tracking.',
  '["Compute unweighted shortest-path distances using BFS","Detect cycles and disconnected components with DFS","Explain Kahn BFS topological sort on Directed Acyclic Graphs (DAGs)"]',
  'Unlike trees, graphs may contain cycles and multiple paths to the same vertex. Marking a vertex visited *when enqueueing* in BFS prevents duplicate queue entries.',
  'BFS expands in concentric distance waves (hop 1, hop 2...), guaranteeing the first time a vertex is reached is via a minimum-edge path.',
  '[{"step_number":1,"title":"Mark Source Visited","detail":"Initialize visited = {start} and queue = deque([(start, 0)])."},{"step_number":2,"title":"Explore Neighbors","detail":"Pop (u, dist); for unvisited v in adj[u], mark visited and enqueue (v, dist + 1)."}]',
  replace('FUNCTION bfs_shortest_hops(adj, start, target):\n  q <- deque([(start, 0)]); visited <- {start}\n  WHILE q not empty:\n    (u, dist) <- popleft(q)\n    IF u == target: RETURN dist\n    FOR v IN adj[u]:\n      IF v NOT IN visited: ADD v TO visited; APPEND (v, dist+1) TO q\n  RETURN -1', '\n', char(10)),
  replace('from collections import deque\n\ndef bfs_shortest_path(adj: dict[int, list[int]], start: int, target: int) -> int:\n    visited = {start}\n    q = deque([(start, 0)])\n    while q:\n        node, dist = q.popleft()\n        if node == target:\n            return dist\n        for nxt in adj.get(node, []):\n            if nxt not in visited:\n                visited.add(nxt)\n                q.append((nxt, dist + 1))\n    return -1', '\n', char(10)),
  '{"title":"Unweighted Shortest Path via BFS","input":"adj={0:[1,2], 1:[3], 2:[3], 3:[]}, start=0, target=3","expected_output":"2","walkthrough":"0 is at dist 0; 1 and 2 at dist 1; 3 is first discovered from 1 at dist 2."}',
  '{"best":"O(1) if start == target","average":"O(V + E)","worst":"O(V + E)","notes":"Each vertex is enqueued once and each edge is inspected at most twice (undirected) or once (directed)."}',
  '{"auxiliary":"O(V) visited set and queue/recursion stack","total":"O(V + E) including graph","notes":"Iterative DFS or BFS avoids Python recursion limit on large line graphs."}',
  '["Marking visited on popleft() instead of on enqueue(), causing exponential/duplicate queue insertions in dense graphs"]',
  '["BFS guarantees shortest paths ONLY when all edge weights are equal; use Dijkstra for non-negative varying weights."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- Topic 21: algo-dp
INSERT INTO learning_topics (id, category_id, skill_id, slug, title, short_description, difficulty, estimated_minutes, display_order, status, required_exercises_count, published_at)
VALUES ('51000000-0000-4000-8000-000000000021', '50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'algo-dp', 'Dynamic Programming (Memoization & Tabulation)', 'Optimal substructure, overlapping subproblems, top-down caching vs bottom-up state transitions (0/1 Knapsack, Coin Change, LCS).', 'advanced', 40, 21, 'published', 2, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT (slug) DO NOTHING;
INSERT INTO learning_lessons (id, topic_id, introduction, learning_objectives, concept_explanation, how_it_works, step_by_step_explanation, pseudocode, python_implementation, worked_example, time_complexity, space_complexity, common_mistakes, important_observations)
VALUES (
  '52000000-0000-4000-8000-000000000021', '51000000-0000-4000-8000-000000000021',
  'Dynamic Programming transforms exponential overlapping-subproblem recursion into polynomial time by storing and reusing each subproblem result once.',
  '["Verify the two DP prerequisites: optimal substructure and overlapping subproblems","Contrast top-down memoization with bottom-up tabulation","Formulate 1D/2D recurrence states and space-optimized transitions"]',
  'Identify a minimal state tuple describing a subproblem uniquely, express its value in terms of smaller states, define base cases, and evaluate in topological order (tabulation) or lazily with a cache (memoization).',
  'In 0/1 Knapsack, iterating capacity backward in a 1D dp array prevents reusing the same item multiple times in one iteration.',
  '[{"step_number":1,"title":"Define State","detail":"dp[w] = max value achievable with capacity w."},{"step_number":2,"title":"Base Case","detail":"dp[0..W] = 0."},{"step_number":3,"title":"Transition","detail":"For each item (wt, val), for w from W down to wt: dp[w] = max(dp[w], dp[w - wt] + val)."}]',
  replace('FUNCTION knapsack_01(weights, values, W):\n  dp <- array of size W + 1 filled with 0\n  FOR i FROM 0 TO length(weights) - 1:\n    FOR w FROM W DOWN TO weights[i]:\n      dp[w] <- MAX(dp[w], dp[w - weights[i]] + values[i])\n  RETURN dp[W]', '\n', char(10)),
  replace('def knapsack_01(weights: list[int], values: list[int], capacity: int) -> int:\n    dp = [0] * (capacity + 1)\n    for wt, val in zip(weights, values):\n        for w in range(capacity, wt - 1, -1):\n            dp[w] = max(dp[w], dp[w - wt] + val)\n    return dp[capacity]\n\nprint(knapsack_01([1, 3, 4], [15, 20, 30], 4))  # 35', '\n', char(10)),
  '{"title":"0/1 Knapsack Space-Optimized DP","input":"weights=[1, 3, 4], values=[15, 20, 30], capacity=4","expected_output":"35","walkthrough":"Combining weight 1 (val 15) + weight 3 (val 20) yields 35, beating single weight 4 (val 30)."}',
  '{"best":"O(N * W) 0/1 Knapsack; O(M * N) LCS","average":"O(states * transition_cost)","worst":"O(N * W) pseudo-polynomial in capacity W","notes":"Number of unique states * work per state gives exact DP complexity."}',
  '{"auxiliary":"O(W) 1D rolling DP (vs O(N * W) 2D table)","total":"O(W)","notes":"Reverse inner loop preserves 0/1 item-once constraint."}',
  '["Iterating capacity forward (0..W) in 1D 0/1 Knapsack — that turns it into Unbounded Knapsack!"]',
  '["Start by writing the clean top-down recursive relation, verify overlapping calls, then memoize or tabulate."]'
) ON CONFLICT (topic_id) DO NOTHING;

-- ==============================================================================
-- 7. TOPIC PREREQUISITES & RELATED EDGES
-- ==============================================================================

INSERT OR IGNORE INTO learning_topic_prerequisites (topic_id, prerequisite_topic_id, relationship_type) VALUES
  ('51000000-0000-4000-8000-000000000002', '51000000-0000-4000-8000-000000000001', 'related'),
  ('51000000-0000-4000-8000-000000000004', '51000000-0000-4000-8000-000000000001', 'prerequisite'),
  ('51000000-0000-4000-8000-000000000005', '51000000-0000-4000-8000-000000000003', 'related'),
  ('51000000-0000-4000-8000-000000000008', '51000000-0000-4000-8000-000000000007', 'prerequisite'),
  ('51000000-0000-4000-8000-000000000009', '51000000-0000-4000-8000-000000000007', 'prerequisite'),
  ('51000000-0000-4000-8000-000000000010', '51000000-0000-4000-8000-000000000006', 'related'),
  ('51000000-0000-4000-8000-000000000011', '51000000-0000-4000-8000-000000000001', 'prerequisite'),
  ('51000000-0000-4000-8000-000000000012', '51000000-0000-4000-8000-000000000013', 'prerequisite'),
  ('51000000-0000-4000-8000-000000000014', '51000000-0000-4000-8000-000000000001', 'prerequisite'),
  ('51000000-0000-4000-8000-000000000015', '51000000-0000-4000-8000-000000000014', 'prerequisite'),
  ('51000000-0000-4000-8000-000000000016', '51000000-0000-4000-8000-000000000013', 'prerequisite'),
  ('51000000-0000-4000-8000-000000000017', '51000000-0000-4000-8000-000000000012', 'prerequisite'),
  ('51000000-0000-4000-8000-000000000018', '51000000-0000-4000-8000-000000000013', 'prerequisite'),
  ('51000000-0000-4000-8000-000000000019', '51000000-0000-4000-8000-000000000007', 'prerequisite'),
  ('51000000-0000-4000-8000-000000000019', '51000000-0000-4000-8000-000000000005', 'prerequisite'),
  ('51000000-0000-4000-8000-000000000020', '51000000-0000-4000-8000-000000000010', 'prerequisite'),
  ('51000000-0000-4000-8000-000000000020', '51000000-0000-4000-8000-000000000005', 'prerequisite'),
  ('51000000-0000-4000-8000-000000000021', '51000000-0000-4000-8000-000000000013', 'prerequisite');

-- ==============================================================================
-- 8. PUBLISHED PRACTICE EXERCISES, OPTIONS & ANSWER KEYS (32 EXERCISES)
-- ==============================================================================

-- Ex 1: Arrays MCQ
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000001', '51000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'multiple_choice', 'Random Access vs Front Insertion', 'Why does accessing arr[k] take O(1) time while list.insert(0, x) takes O(N) time in a contiguous dynamic array?', NULL, 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000000101', '53000000-0000-4000-8000-000000000001', 'A', 'arr[k] uses direct base + k * stride address calculation, whereas insert(0, x) must shift all N existing elements right.', 1, 1),
  ('54000000-0000-4000-8000-000000000102', '53000000-0000-4000-8000-000000000001', 'B', 'insert(0, x) recalculates every element hash value.', 0, 2),
  ('54000000-0000-4000-8000-000000000103', '53000000-0000-4000-8000-000000000001', 'C', 'arr[k] uses binary search internally.', 0, 3),
  ('54000000-0000-4000-8000-000000000104', '53000000-0000-4000-8000-000000000001', 'D', 'Python lists are singly linked lists.', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000001', 'Contiguous arrays compute any index address in O(1), while inserting at index 0 requires shifting N elements to maintain contiguity.');

-- Ex 2: Arrays Output
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000002', '51000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'output_prediction', 'Prefix Sum Query Output', 'What does the Python snippet print?', replace('nums = [4, -1, 6, 2]\nprefix = [0]\nfor x in nums:\n    prefix.append(prefix[-1] + x)\nprint(prefix[3] - prefix[1])', '\n', char(10)), 'easy', 'objective_key', 'published', 2);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000000201', '53000000-0000-4000-8000-000000000002', 'A', '9', 0, 1),
  ('54000000-0000-4000-8000-000000000202', '53000000-0000-4000-8000-000000000002', 'B', '5', 1, 2),
  ('54000000-0000-4000-8000-000000000203', '53000000-0000-4000-8000-000000000002', 'C', '7', 0, 3),
  ('54000000-0000-4000-8000-000000000204', '53000000-0000-4000-8000-000000000002', 'D', '11', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000002', 'prefix = [0, 4, 3, 9, 11]. prefix[3] - prefix[1] = 9 - 4 = 5 (sum of nums[1] + nums[2] = -1 + 6).');

-- Ex 3: Arrays Manual
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, input_format, sample_cases, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000003', '51000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'problem_solving', 'Product of Array Except Self (Manual Practice)', 'Given an integer list nums, describe and implement a Python function returning answer[i] equal to the product of all elements except nums[i] in O(N) time without division.', 'List of integers nums (length >= 2)', '[{"input":"[1, 2, 3, 4]","expected_output":"[24, 12, 8, 6]","explanation":"Prefix products [1,1,2,6] * Suffix products [24,12,4,1]."}]', 'medium', 'manual_practice', 'published', 3);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, reference_solution_python, explanation)
VALUES ('53000000-0000-4000-8000-000000000003', replace('def product_except_self(nums: list[int]) -> list[int]:\n    n = len(nums)\n    out = [1] * n\n    left = 1\n    for i in range(n):\n        out[i] = left\n        left *= nums[i]\n    right = 1\n    for i in range(n - 1, -1, -1):\n        out[i] *= right\n        right *= nums[i]\n    return out', '\n', char(10)), 'Two linear passes accumulate prefix products from left and suffix products from right in O(N) time and O(1) extra space beyond output.');

-- Ex 4: Strings MCQ
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000004', '51000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003', 'multiple_choice', 'String Building Complexity', 'In Python, what is the worst-case time complexity of building a length-N string by calling s = s + ch inside an N-iteration loop?', NULL, 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000000401', '53000000-0000-4000-8000-000000000004', 'A', 'O(1)', 0, 1),
  ('54000000-0000-4000-8000-000000000002', '53000000-0000-4000-8000-000000000004', 'B', 'O(log N)', 0, 2),
  ('54000000-0000-4000-8000-000000000403', '53000000-0000-4000-8000-000000000004', 'C', 'O(N)', 0, 3),
  ('54000000-0000-4000-8000-000000000404', '53000000-0000-4000-8000-000000000004', 'D', 'O(N^2)', 1, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000004', 'Because Python strings are immutable, each += copies all characters accumulated so far: 1 + 2 + ... + N = O(N^2).');

-- Ex 5: Strings Code Reading
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000005', '51000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003', 'code_reading', 'Anagram Counter Logic', 'What does this code return when called as check("listen", "silent")?', replace('def check(a: str, b: str) -> bool:\n    if len(a) != len(b): return False\n    counts = {}\n    for ch in a: counts[ch] = counts.get(ch, 0) + 1\n    for ch in b:\n        counts[ch] = counts.get(ch, 0) - 1\n        if counts[ch] < 0: return False\n    return True', '\n', char(10)), 'easy', 'objective_key', 'published', 2);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000000501', '53000000-0000-4000-8000-000000000005', 'A', 'True', 1, 1),
  ('54000000-0000-4000-8000-000000000502', '53000000-0000-4000-8000-000000000005', 'B', 'False', 0, 2),
  ('54000000-0000-4000-8000-000000000503', '53000000-0000-4000-8000-000000000005', 'C', 'Raises KeyError', 0, 3),
  ('54000000-0000-4000-8000-000000000504', '53000000-0000-4000-8000-000000000005', 'D', 'Returns None', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000005', 'Lengths match (6 == 6) and every character count balances cleanly to 0, returning True in O(N) time.');

-- Ex 6: Linked Lists MCQ
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000006', '51000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', 'multiple_choice', 'Head Insertion Complexity', 'What is the time complexity of inserting a new node at the head of a singly linked list?', NULL, 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000000601', '53000000-0000-4000-8000-000000000006', 'A', 'O(1)', 1, 1),
  ('54000000-0000-4000-8000-000000000602', '53000000-0000-4000-8000-000000000006', 'B', 'O(log N)', 0, 2),
  ('54000000-0000-4000-8000-000000000603', '53000000-0000-4000-8000-000000000006', 'C', 'O(N)', 0, 3),
  ('54000000-0000-4000-8000-000000000604', '53000000-0000-4000-8000-000000000006', 'D', 'O(N log N)', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000006', 'Pointing new_node.next = head and updating head = new_node takes constant O(1) pointer operations.');

-- Ex 7: Linked Lists Code Reading
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000007', '51000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', 'code_reading', 'Fast/Slow Pointer Outcome', 'In a cycle-free list 10 -> 20 -> 30 -> 40 -> 50 -> None, what value does slow.val hold when the loop ends?', replace('slow = fast = head\nwhile fast and fast.next:\n    slow = slow.next\n    fast = fast.next.next', '\n', char(10)), 'medium', 'objective_key', 'published', 2);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000000701', '53000000-0000-4000-8000-000000000007', 'A', '20', 0, 1),
  ('54000000-0000-4000-8000-000000000702', '53000000-0000-4000-8000-000000000007', 'B', '30', 1, 2),
  ('54000000-0000-4000-8000-000000000703', '53000000-0000-4000-8000-000000000007', 'C', '40', 0, 3),
  ('54000000-0000-4000-8000-000000000704', '53000000-0000-4000-8000-000000000007', 'D', '50', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000007', 'Starts at 10/10 -> 20/30 -> 30/50; fast.next is None so loop terminates with slow at middle node 30.');

-- Ex 8: Stacks Output
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000008', '51000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000003', 'output_prediction', 'LIFO Stack Trace', 'What is printed by the following Python stack operations?', replace('st = []\nfor x in [3, 6, 9]:\n    st.append(x)\nst.pop()\nst.append(12)\nprint(st[-1], len(st))', '\n', char(10)), 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000000801', '53000000-0000-4000-8000-000000000008', 'A', '9 3', 0, 1),
  ('54000000-0000-4000-8000-000000000802', '53000000-0000-4000-8000-000000000008', 'B', '12 3', 1, 2),
  ('54000000-0000-4000-8000-000000000803', '53000000-0000-4000-8000-000000000008', 'C', '12 4', 0, 3),
  ('54000000-0000-4000-8000-000000000804', '53000000-0000-4000-8000-000000000008', 'D', '6 2', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000008', 'Stack goes [3,6,9] -> pop 9 -> [3,6] -> push 12 -> [3,6,12]. Top is 12 and length is 3.');

-- Ex 9: Stacks MCQ
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000009', '51000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000003', 'multiple_choice', 'Monotonic Stack Amortization', 'Why is the Next Greater Element monotonic stack algorithm O(N) overall rather than O(N^2) despite the inner while loop?', NULL, 'medium', 'objective_key', 'published', 2);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000000901', '53000000-0000-4000-8000-000000000009', 'A', 'Because the input must be sorted first.', 0, 1),
  ('54000000-0000-4000-8000-000000000902', '53000000-0000-4000-8000-000000000009', 'B', 'Because each element is pushed onto the stack once and popped at most once across the entire traversal.', 1, 2),
  ('54000000-0000-4000-8000-000000000903', '53000000-0000-4000-8000-000000000009', 'C', 'Because the inner while loop runs at most log N times.', 0, 3),
  ('54000000-0000-4000-8000-000000000904', '53000000-0000-4000-8000-000000000009', 'D', 'Because Python optimizes nested loops automatically.', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000009', 'Amortized aggregate analysis: at most N pushes and N pops occur in total, giving O(N).');

-- Ex 10: Queues MCQ
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000010', '51000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000003', 'multiple_choice', 'Python Queue Data Structure Choice', 'Which Python standard-library structure guarantees O(1) removals from the front of a queue?', NULL, 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000001001', '53000000-0000-4000-8000-000000000010', 'A', 'list.pop(0)', 0, 1),
  ('54000000-0000-4000-8000-000000001002', '53000000-0000-4000-8000-000000000010', 'B', 'collections.deque.popleft()', 1, 2),
  ('54000000-0000-4000-8000-000000001003', '53000000-0000-4000-8000-000000000010', 'C', 'set.pop()', 0, 3),
  ('54000000-0000-4000-8000-000000001004', '53000000-0000-4000-8000-000000000010', 'D', 'tuple slicing', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000010', 'collections.deque supports O(1) append and popleft, whereas list.pop(0) shifts all elements in O(N).');

-- Ex 11: Hash Tables MCQ
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000011', '51000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000003', 'multiple_choice', 'Dictionary Key Constraint', 'Which of the following can safely be used as a key in a Python dict?', NULL, 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000001101', '53000000-0000-4000-8000-000000000011', 'A', '[1, 2, 3]', 0, 1),
  ('54000000-0000-4000-8000-000000001102', '53000000-0000-4000-8000-000000000011', 'B', '{"a": 1}', 0, 2),
  ('54000000-0000-4000-8000-000000001103', '53000000-0000-4000-8000-000000000011', 'C', '(1, "py")', 1, 3),
  ('54000000-0000-4000-8000-000000001104', '53000000-0000-4000-8000-000000000011', 'D', '{1, 2}', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000011', 'Dictionary keys must be immutable/hashable. Tuples of immutable values are hashable, while lists, dicts, and sets are mutable.');

-- Ex 12: Hash Tables Code Reading
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000012', '51000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000003', 'code_reading', 'Frequency Duplicate Check', 'What is the time complexity of finding the first duplicate via a hash set in an array of N integers (expected)?', replace('seen = set()\nfor x in nums:\n    if x in seen:\n        return x\n    seen.add(x)', '\n', char(10)), 'easy', 'objective_key', 'published', 2);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000001201', '53000000-0000-4000-8000-000000000012', 'A', 'O(1)', 0, 1),
  ('54000000-0000-4000-8000-000000001202', '53000000-0000-4000-8000-000000000012', 'B', 'O(log N)', 0, 2),
  ('54000000-0000-4000-8000-000000001203', '53000000-0000-4000-8000-000000000012', 'C', 'O(N)', 1, 3),
  ('54000000-0000-4000-8000-000000001204', '53000000-0000-4000-8000-000000000012', 'D', 'O(N^2)', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000012', 'Single pass of N elements with expected O(1) set lookup/insert per step takes O(N) average time.');

-- Ex 13: Trees MCQ
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000013', '51000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000003', 'multiple_choice', 'Binary Tree Edge Count', 'Every non-empty tree with N nodes has exactly how many edges?', NULL, 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000001301', '53000000-0000-4000-8000-000000000013', 'A', 'N edges', 0, 1),
  ('54000000-0000-4000-8000-000000001302', '53000000-0000-4000-8000-000000000013', 'B', 'N - 1 edges', 1, 2),
  ('54000000-0000-4000-8000-000000001303', '53000000-0000-4000-8000-000000000013', 'C', 'N + 1 edges', 0, 3),
  ('54000000-0000-4000-8000-000000001304', '53000000-0000-4000-8000-000000000013', 'D', '2 * N edges', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000013', 'Every node except the root has exactly 1 incoming parent edge, totaling N - 1 edges.');

-- Ex 14 & 15: BST
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000014', '51000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000003', 'multiple_choice', 'BST Worst-Case Search Complexity', 'What is the worst-case time complexity to search in an unbalanced BST formed by inserting [1, 2, 3, ..., N] in sorted order?', NULL, 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000001401', '53000000-0000-4000-8000-000000000014', 'A', 'O(1)', 0, 1),
  ('54000000-0000-4000-8000-000000001402', '53000000-0000-4000-8000-000000000014', 'B', 'O(log N)', 0, 2),
  ('54000000-0000-4000-8000-000000001403', '53000000-0000-4000-8000-000000000014', 'C', 'O(N)', 1, 3),
  ('54000000-0000-4000-8000-000000001404', '53000000-0000-4000-8000-000000000014', 'D', 'O(N log N)', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000014', 'Inserting sorted keys into an unbalanced BST produces a right-skewed chain of height N, degrading search to O(N).');

INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000015', '51000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000003', 'code_reading', 'Inorder Traversal Order', 'For any valid Binary Search Tree, visiting left subtree, then node.val, then right subtree outputs keys in what order?', replace('def inorder(node):\n    if not node: return\n    inorder(node.left)\n    print(node.val)\n    inorder(node.right)', '\n', char(10)), 'easy', 'objective_key', 'published', 2);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000001501', '53000000-0000-4000-8000-000000000015', 'A', 'Reverse descending order', 0, 1),
  ('54000000-0000-4000-8000-000000001502', '53000000-0000-4000-8000-000000000015', 'B', 'Level-by-level BFS order', 0, 2),
  ('54000000-0000-4000-8000-000000001503', '53000000-0000-4000-8000-000000000015', 'C', 'Ascending sorted order', 1, 3),
  ('54000000-0000-4000-8000-000000001504', '53000000-0000-4000-8000-000000000015', 'D', 'Insertion order', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000015', 'Left < Node < Right guarantees inorder traversal emits keys in ascending order.');

-- Ex 16 & 17: Heaps
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000016', '51000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000003', 'multiple_choice', 'Bottom-Up Heapify Complexity', 'What is the tightest time complexity of building a binary heap from an unsorted array of N items using Floyd bottom-up heapify (heapq.heapify)?', NULL, 'medium', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000001601', '53000000-0000-4000-8000-000000000016', 'A', 'O(N)', 1, 1),
  ('54000000-0000-4000-8000-000000001602', '53000000-0000-4000-8000-000000000016', 'B', 'O(N log N)', 0, 2),
  ('54000000-0000-4000-8000-000000001603', '53000000-0000-4000-8000-000000000016', 'C', 'O(log N)', 0, 3),
  ('54000000-0000-4000-8000-000000001604', '53000000-0000-4000-8000-000000000016', 'D', 'O(N^2)', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000016', 'Most nodes sit near the leaves with small sift-down distances; summing work across levels converges to linear O(N) time.');

INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000017', '51000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000003', 'output_prediction', 'Python heapq Output', 'What does this Python snippet print?', replace('import heapq\nh = [7, 2, 9, 4]\nheapq.heapify(h)\nprint(heapq.heappop(h), heapq.heappop(h))', '\n', char(10)), 'easy', 'objective_key', 'published', 2);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000001701', '53000000-0000-4000-8000-000000000017', 'A', '9 7', 0, 1),
  ('54000000-0000-4000-8000-000000001702', '53000000-0000-4000-8000-000000000017', 'B', '7 2', 0, 2),
  ('54000000-0000-4000-8000-000000001703', '53000000-0000-4000-8000-000000000017', 'C', '2 4', 1, 3),
  ('54000000-0000-4000-8000-000000001704', '53000000-0000-4000-8000-000000000017', 'D', '4 2', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000017', 'Python heapq implements a min-heap, so consecutive heappop calls extract the smallest elements: 2 then 4.');

-- Ex 18: Graphs MCQ
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000018', '51000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000003', 'multiple_choice', 'Sparse Graph Space Efficiency', 'For a sparse graph with V = 10,000 vertices and E = 20,000 edges, which representation uses asymptotically less memory?', NULL, 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000001801', '53000000-0000-4000-8000-000000000018', 'A', 'Adjacency Matrix O(V^2)', 0, 1),
  ('54000000-0000-4000-8000-000000001802', '53000000-0000-4000-8000-000000000018', 'B', 'Adjacency List O(V + E)', 1, 2),
  ('54000000-0000-4000-8000-000000001803', '53000000-0000-4000-8000-000000000018', 'C', 'Both require identical O(V^2) space', 0, 3),
  ('54000000-0000-4000-8000-000000001804', '53000000-0000-4000-8000-000000000018', 'D', 'Complete Binary Tree', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000018', 'An adjacency list uses O(V + E) = ~30k entries, whereas an adjacency matrix requires V^2 = 100,000,000 cells.');

-- Ex 19 & 20: Searching
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000019', '51000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000004', 'multiple_choice', 'Binary Search Precondition', 'Which condition is strictly required for standard binary search to guarantee correctness?', NULL, 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000001901', '53000000-0000-4000-8000-000000000019', 'A', 'Elements must all be distinct.', 0, 1),
  ('54000000-0000-4000-8000-000000001902', '53000000-0000-4000-8000-000000000019', 'B', 'The array or predicate space must be monotonic / sorted.', 1, 2),
  ('54000000-0000-4000-8000-000000001903', '53000000-0000-4000-8000-000000000019', 'C', 'Array length must be a power of 2.', 0, 3),
  ('54000000-0000-4000-8000-000000001904', '53000000-0000-4000-8000-000000000019', 'D', 'All elements must be positive integers.', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000019', 'Binary search eliminates half the interval only when elements/predicates are ordered monotonically.');

INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000020', '51000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000004', 'output_prediction', 'Midpoint Steps Count', 'On a sorted array of 1,000,000 elements, approximately how many comparisons does binary search need in the worst case?', NULL, 'easy', 'objective_key', 'published', 2);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000002001', '53000000-0000-4000-8000-000000000020', 'A', '~20 comparisons', 1, 1),
  ('54000000-0000-4000-8000-000000002002', '53000000-0000-4000-8000-000000000020', 'B', '~1,000 comparisons', 0, 2),
  ('54000000-0000-4000-8000-000000002003', '53000000-0000-4000-8000-000000000020', 'C', '~500,000 comparisons', 0, 3),
  ('54000000-0000-4000-8000-000000002004', '53000000-0000-4000-8000-000000000020', 'D', '~100 comparisons', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000020', 'log2(1,000,000) is ~19.93, so at most ~20 halvings are needed.');

-- Ex 21 & 22: Sorting
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000021', '51000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000004', 'multiple_choice', 'Merge Sort vs Quick Sort Guarantees', 'Which statement accurately compares Merge Sort and standard Quick Sort?', NULL, 'medium', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000002101', '53000000-0000-4000-8000-000000000021', 'A', 'Quick Sort guarantees O(N log N) worst-case time while Merge Sort is O(N^2).', 0, 1),
  ('54000000-0000-4000-8000-000000002102', '53000000-0000-4000-8000-000000000021', 'B', 'Merge Sort guarantees O(N log N) worst-case time and stability, using O(N) auxiliary space.', 1, 2),
  ('54000000-0000-4000-8000-000000002103', '53000000-0000-4000-8000-000000000021', 'C', 'Merge Sort runs in O(1) extra space on arrays.', 0, 3),
  ('54000000-0000-4000-8000-000000002104', '53000000-0000-4000-8000-000000000021', 'D', 'Quick Sort is always stable.', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000021', 'Merge Sort guarantees O(N log N) worst-case time and stability with O(N) auxiliary buffer; Quick Sort has O(N^2) worst case.');

INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000022', '51000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000004', 'code_reading', 'Merge Stability Detail', 'Why does using `left[i] <= right[j]` instead of `<` matter when merging sorted subarrays?', replace('if left[i] <= right[j]:\n    merged.append(left[i])', '\n', char(10)), 'medium', 'objective_key', 'published', 2);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000002201', '53000000-0000-4000-8000-000000000022', 'A', 'It avoids IndexError.', 0, 1),
  ('54000000-0000-4000-8000-000000002202', '53000000-0000-4000-8000-000000000022', 'B', 'It preserves relative order of equal elements (stability).', 1, 2),
  ('54000000-0000-4000-8000-000000002203', '53000000-0000-4000-8000-000000000022', 'C', 'It improves worst-case time to O(N).', 0, 3),
  ('54000000-0000-4000-8000-000000002204', '53000000-0000-4000-8000-000000000022', 'D', 'It sorts in descending order.', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000022', 'Taking from the left half on ties ensures elements originally earlier remain earlier.');

-- Ex 23: Recursion Output
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000023', '51000000-0000-4000-8000-000000000013', '10000000-0000-4000-8000-000000000004', 'output_prediction', 'Binary Exponentiation Trace', 'How many recursive calls to fast_pow execute for fast_pow(2, 8) including the initial call (when base case exp==0 returns)?', replace('def fast_pow(x, n):\n    if n == 0: return 1\n    h = fast_pow(x, n // 2)\n    return h * h if n % 2 == 0 else x * h * h', '\n', char(10)), 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000002301', '53000000-0000-4000-8000-000000000023', 'A', '8 calls', 0, 1),
  ('54000000-0000-4000-8000-000000002302', '53000000-0000-4000-8000-000000000023', 'B', '5 calls', 1, 2),
  ('54000000-0000-4000-8000-000000002303', '53000000-0000-4000-8000-000000000023', 'C', '9 calls', 0, 3),
  ('54000000-0000-4000-8000-000000002304', '53000000-0000-4000-8000-000000000023', 'D', '2 calls', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000023', 'n progresses: 8 -> 4 -> 2 -> 1 -> 0 (5 calls total), O(log N).');

-- Ex 24: Two Pointers MCQ
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000024', '51000000-0000-4000-8000-000000000014', '10000000-0000-4000-8000-000000000004', 'multiple_choice', 'Two-Pointer Precondition', 'Why does opposite-end sum shrinking (left++ if sum < target, right-- if sum > target) fail on unsorted arrays?', NULL, 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000002401', '53000000-0000-4000-8000-000000000024', 'A', 'Because Python cannot index unsorted arrays.', 0, 1),
  ('54000000-0000-4000-8000-000000002402', '53000000-0000-4000-8000-000000000024', 'B', 'Moving left rightward might decrease the sum and moving right leftward might increase it.', 1, 2),
  ('54000000-0000-4000-8000-000000002403', '53000000-0000-4000-8000-000000000024', 'C', 'Two pointers always takes O(N^2) time.', 0, 3),
  ('54000000-0000-4000-8000-000000002404', '53000000-0000-4000-8000-000000000024', 'D', 'It only works on even-length arrays.', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000024', 'Monotonic elimination depends on sorted ordering so left++ strictly non-decreases and right-- strictly non-increases the sum.');

-- Ex 25 & 26: Sliding Window
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000025', '51000000-0000-4000-8000-000000000015', '10000000-0000-4000-8000-000000000004', 'output_prediction', 'Fixed Window Update', 'What does this sliding window code print?', replace('nums = [1, 4, 2, 10, 2, 3]\nw = sum(nums[:3])\nbest = w\nfor r in range(3, len(nums)):\n    w += nums[r] - nums[r - 3]\n    best = max(best, w)\nprint(best)', '\n', char(10)), 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000002501', '53000000-0000-4000-8000-000000000025', 'A', '15', 0, 1),
  ('54000000-0000-4000-8000-000000002502', '53000000-0000-4000-8000-000000000025', 'B', '16', 1, 2),
  ('54000000-0000-4000-8000-000000002503', '53000000-0000-4000-8000-000000000025', 'C', '14', 0, 3),
  ('54000000-0000-4000-8000-000000002504', '53000000-0000-4000-8000-000000000025', 'D', '12', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000025', 'Subarray [4, 2, 10] has sum 16, which is larger than [1,4,2]=7, [2,10,2]=14, [10,2,3]=15.');

INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000026', '51000000-0000-4000-8000-000000000015', '10000000-0000-4000-8000-000000000004', 'multiple_choice', 'Negative Numbers & Variable Windows', 'When finding the longest subarray with sum == K, if the array contains negative numbers, what happens to the standard shrinking two-pointer sliding window?', NULL, 'medium', 'objective_key', 'published', 2);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000002601', '53000000-0000-4000-8000-000000000026', 'A', 'It continues to work in O(N) without modification.', 0, 1),
  ('54000000-0000-4000-8000-000000002602', '53000000-0000-4000-8000-000000000026', 'B', 'It breaks because shrinking left might increase the sum, violating monotonicity; use prefix sums + hash map instead.', 1, 2),
  ('54000000-0000-4000-8000-000000002603', '53000000-0000-4000-8000-000000000026', 'C', 'It becomes O(log N).', 0, 3),
  ('54000000-0000-4000-8000-000000002604', '53000000-0000-4000-8000-000000000026', 'D', 'It works if you sort the array first.', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000026', 'Negative elements prevent monotonic window shrinking; prefix-sum differences with a hash map handle arbitrary integers in O(N).');

-- Ex 27: Divide & Conquer
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000027', '51000000-0000-4000-8000-000000000016', '10000000-0000-4000-8000-000000000004', 'multiple_choice', 'Divide and Conquer vs Dynamic Programming', 'What key property distinguishes Dynamic Programming from Divide and Conquer?', NULL, 'medium', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000002701', '53000000-0000-4000-8000-000000000027', 'A', 'Divide and Conquer cannot use recursion.', 0, 1),
  ('54000000-0000-4000-8000-000000002702', '53000000-0000-4000-8000-000000000027', 'B', 'DP solves problems with overlapping subproblems by caching results, whereas Divide and Conquer splits into independent subproblems.', 1, 2),
  ('54000000-0000-4000-8000-000000002703', '53000000-0000-4000-8000-000000000027', 'C', 'DP always uses less memory than Divide and Conquer.', 0, 3),
  ('54000000-0000-4000-8000-000000002704', '53000000-0000-4000-8000-000000000027', 'D', 'Divide and Conquer has exponential complexity.', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000027', 'Independent subproblems belong to Divide and Conquer; overlapping subproblems justify DP memoization/tabulation.');

-- Ex 28 & 29: Greedy
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000028', '51000000-0000-4000-8000-000000000017', '10000000-0000-4000-8000-000000000004', 'multiple_choice', 'Greedy Choice Validity', 'For Interval Scheduling (maximum number of non-overlapping intervals), which sorting criterion guarantees an optimal greedy solution?', NULL, 'medium', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000002801', '53000000-0000-4000-8000-000000000028', 'A', 'Sort by shortest duration.', 0, 1),
  ('54000000-0000-4000-8000-000000002802', '53000000-0000-4000-8000-000000000028', 'B', 'Sort by earliest start time.', 0, 2),
  ('54000000-0000-4000-8000-000000002803', '53000000-0000-4000-8000-000000000028', 'C', 'Sort by earliest end/finish time.', 1, 3),
  ('54000000-0000-4000-8000-000000002804', '53000000-0000-4000-8000-000000000028', 'D', 'Sort by longest duration.', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000028', 'Choosing the interval with the earliest end time always leaves maximum remaining room for subsequent intervals.');

INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000029', '51000000-0000-4000-8000-000000000017', '10000000-0000-4000-8000-000000000004', 'multiple_choice', 'Greedy Failure Case', 'Why does sorting items by value/weight ratio fail for the 0/1 Knapsack problem?', NULL, 'medium', 'objective_key', 'published', 2);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000002901', '53000000-0000-4000-8000-000000000029', 'A', 'Because items cannot be split fractionally; taking a high-ratio item may waste remaining capacity that two other items could fill better.', 1, 1),
  ('54000000-0000-4000-8000-000000002902', '53000000-0000-4000-8000-000000000029', 'B', 'Because sorting takes O(N log N).', 0, 2),
  ('54000000-0000-4000-8000-000000002903', '53000000-0000-4000-8000-000000000029', 'C', 'Because weights cannot be integers.', 0, 3),
  ('54000000-0000-4000-8000-000000002904', '53000000-0000-4000-8000-000000000029', 'D', 'It actually always succeeds for 0/1 Knapsack.', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000029', 'In 0/1 Knapsack items are indivisible; greedy works for Fractional Knapsack, while 0/1 requires DP.');

-- Ex 30: Backtracking
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000030', '51000000-0000-4000-8000-000000000018', '10000000-0000-4000-8000-000000000004', 'code_reading', 'Backtracking State Cleanup', 'Why is `path.pop()` essential after the recursive call in backtracking?', replace('path.append(choice)\ndfs(next_idx)\npath.pop()', '\n', char(10)), 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000003001', '53000000-0000-4000-8000-000000000030', 'A', 'To prevent stack overflow.', 0, 1),
  ('54000000-0000-4000-8000-000000003002', '53000000-0000-4000-8000-000000000030', 'B', 'To undo the current choice so sibling branches reuse a clean path state.', 1, 2),
  ('54000000-0000-4000-8000-000000003003', '53000000-0000-4000-8000-000000000030', 'C', 'To sort the final results.', 0, 3),
  ('54000000-0000-4000-8000-000000003004', '53000000-0000-4000-8000-000000000030', 'D', 'To convert list to tuple.', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000030', 'Because path is mutated in place, popping restores the state before exploring the next candidate.');

-- Ex 31 & 32: Tree Traversal
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000031', '51000000-0000-4000-8000-000000000019', '10000000-0000-4000-8000-000000000004', 'output_prediction', 'Preorder Traversal Sequence', 'Given root 1 with left child 2 (children 4, 5) and right child 3, what is the Preorder (Node, Left, Right) sequence?', NULL, 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000003101', '53000000-0000-4000-8000-000000000031', 'A', '4, 2, 5, 1, 3', 0, 1),
  ('54000000-0000-4000-8000-000000003102', '53000000-0000-4000-8000-000000000031', 'B', '1, 2, 4, 5, 3', 1, 2),
  ('54000000-0000-4000-8000-000000003103', '53000000-0000-4000-8000-000000000031', 'C', '4, 5, 2, 3, 1', 0, 3),
  ('54000000-0000-4000-8000-000000003104', '53000000-0000-4000-8000-000000000031', 'D', '1, 2, 3, 4, 5', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000031', 'Preorder visits root 1 -> left subtree (2 -> 4 -> 5) -> right subtree (3) = 1, 2, 4, 5, 3.');

INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000032', '51000000-0000-4000-8000-000000000019', '10000000-0000-4000-8000-000000000004', 'multiple_choice', 'BFS Level-Order Space', 'What is the worst-case auxiliary space complexity of BFS level-order traversal on a complete binary tree with N nodes?', NULL, 'medium', 'objective_key', 'published', 2);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000003201', '53000000-0000-4000-8000-000000000032', 'A', 'O(1)', 0, 1),
  ('54000000-0000-4000-8000-000000003202', '53000000-0000-4000-8000-000000000032', 'B', 'O(log N)', 0, 2),
  ('54000000-0000-4000-8000-000000003203', '53000000-0000-4000-8000-000000000032', 'C', 'O(N)', 1, 3),
  ('54000000-0000-4000-8000-000000003204', '53000000-0000-4000-8000-000000000032', 'D', 'O(N^2)', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000032', 'The bottom level of a complete binary tree holds ~N/2 nodes simultaneously in the queue, which is O(N).');

-- Ex 33 & 34: Graph Traversal
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000033', '51000000-0000-4000-8000-000000000020', '10000000-0000-4000-8000-000000000004', 'multiple_choice', 'BFS Unweighted Shortest Path', 'Which traversal guarantees finding the shortest path (fewest edges) from a source vertex in an unweighted graph?', NULL, 'easy', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000003301', '53000000-0000-4000-8000-000000000033', 'A', 'Depth-First Search (DFS)', 0, 1),
  ('54000000-0000-4000-8000-000000003302', '53000000-0000-4000-8000-000000000033', 'B', 'Breadth-First Search (BFS)', 1, 2),
  ('54000000-0000-4000-8000-000000003303', '53000000-0000-4000-8000-000000000033', 'C', 'Postorder Traversal', 0, 3),
  ('54000000-0000-4000-8000-000000003304', '53000000-0000-4000-8000-000000000033', 'D', 'Heapify', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000033', 'BFS explores vertices in non-decreasing order of hop distance from the start vertex.');

INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000034', '51000000-0000-4000-8000-000000000020', '10000000-0000-4000-8000-000000000004', 'multiple_choice', 'Graph Traversal Complexity', 'Using an adjacency list and a visited set, what is the time complexity of BFS/DFS on a connected graph with V vertices and E edges?', NULL, 'easy', 'objective_key', 'published', 2);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000003401', '53000000-0000-4000-8000-000000000034', 'A', 'O(V * E)', 0, 1),
  ('54000000-0000-4000-8000-000000003402', '53000000-0000-4000-8000-000000000034', 'B', 'O(V + E)', 1, 2),
  ('54000000-0000-4000-8000-000000003403', '53000000-0000-4000-8000-000000000034', 'C', 'O(V^2)', 0, 3),
  ('54000000-0000-4000-8000-000000003404', '53000000-0000-4000-8000-000000000034', 'D', 'O(E log V)', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000034', 'Each vertex is visited once and each edge is examined a constant number of times -> O(V + E).');

-- Ex 35 & 36: Dynamic Programming
INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000035', '51000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000004', 'multiple_choice', '0/1 Knapsack 1D Loop Direction', 'When optimizing 0/1 Knapsack space from a 2D table to a 1D array dp[0..W], why must the capacity loop run backward from W down to wt?', NULL, 'hard', 'objective_key', 'published', 1);
INSERT OR IGNORE INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order) VALUES
  ('54000000-0000-4000-8000-000000003501', '53000000-0000-4000-8000-000000000035', 'A', 'Backward loops run faster in CPU cache.', 0, 1),
  ('54000000-0000-4000-8000-000000003502', '53000000-0000-4000-8000-000000000035', 'B', 'To ensure dp[w - wt] reflects the previous row (without reusing the current item multiple times).', 1, 2),
  ('54000000-0000-4000-8000-000000003503', '53000000-0000-4000-8000-000000000035', 'C', 'To sort weights in descending order.', 0, 3),
  ('54000000-0000-4000-8000-000000003504', '53000000-0000-4000-8000-000000000035', 'D', 'It makes the time complexity O(N).', 0, 4);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, explanation)
VALUES ('53000000-0000-4000-8000-000000000035', 'Iterating forward overwrites dp[w - wt] with values that may already include the current item, converting 0/1 into Unbounded Knapsack.');

INSERT OR IGNORE INTO learning_exercises (id, topic_id, skill_id, exercise_type, title, question_statement, input_format, sample_cases, difficulty, evaluation_mode, status, display_order)
VALUES ('53000000-0000-4000-8000-000000000036', '51000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000004', 'problem_solving', 'Coin Change Minimum Coins (Manual Practice)', 'Given coin denominations coins and target amount, write a bottom-up Python DP function returning the fewest coins needed to make amount (or -1 if impossible).', 'coins: list[int], amount: int >= 0', '[{"input":"coins = [1, 2, 5], amount = 11","expected_output":"3","explanation":"11 = 5 + 5 + 1 uses 3 coins."},{"input":"coins = [2], amount = 3","expected_output":"-1","explanation":"Cannot form 3 using only 2s."}]', 'medium', 'manual_practice', 'published', 2);
INSERT OR IGNORE INTO learning_exercise_keys (exercise_id, reference_solution_python, explanation)
VALUES ('53000000-0000-4000-8000-000000000036', replace('def coin_change(coins: list[int], amount: int) -> int:\n    INF = amount + 1\n    dp = [INF] * (amount + 1)\n    dp[0] = 0\n    for a in range(1, amount + 1):\n        for c in coins:\n            if c <= a:\n                dp[a] = min(dp[a], dp[a - c] + 1)\n    return dp[amount] if dp[amount] <= amount else -1', '\n', char(10)), 'Bottom-up tabulation computes optimal minimum coins for every sub-amount 1..amount in O(amount * len(coins)) time and O(amount) space.');

-- ==============================================================================
-- 9. DEFAULT NON-SECRET SYSTEM SETTINGS
-- ==============================================================================

INSERT OR IGNORE INTO system_settings (key, value, description) VALUES
  ('platform_mode', 'local_sqlite', 'Database execution mode (local_sqlite standalone).'),
  ('default_assessment_duration_minutes', '60', 'Default assessment time limit in minutes (30-180).'),
  ('default_passing_percentage', '60', 'Default assessment passing threshold percentage (1-100).'),
  ('question_cooldown_days', '30', 'Repeat-prevention cooldown period in days for student question selection.'),
  ('recent_attempts_exclusion_count', '3', 'Number of recent submitted attempts from which questions are excluded.'),
  ('gemini_model', 'gemini-4-hydrogen', 'Preferred Gemini model alias when server GEMINI_API_KEY is configured.'),
  ('ml_explanation_default_mode', 'shap_with_tree_path', 'Preferred explanation strategy for Python FastAPI Decision Tree XAI.');
