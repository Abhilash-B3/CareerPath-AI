-- ==============================================================================
-- CareerPath AI — SQLite Migration 003: Verified 6-Skill Question Bank
-- Description: Seeds 144 original, non-duplicate, approved MCQ questions
--              (24 per approved skill, 4 per topic across all 36 topics)
--              spanning Easy, Medium, and Hard difficulties with 4 options each,
--              detailed explanations, and curriculum provenance metadata.
--              Idempotent via INSERT OR IGNORE on deterministic UUIDs.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- SKILL_01: PYTHON (24 Questions across Topics 101..106)
-- ------------------------------------------------------------------------------

INSERT OR IGNORE INTO questions (id, skill_id, topic_id, question_text, question_type, difficulty, explanation, marks, source_type, verification_status, approved_at, is_active) VALUES
  ('50000000-0000-4000-8000-000000000101', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000101', 'In Python 3, which built-in collection type is immutable after creation and can be used as a dictionary key if all its elements are hashable?', 'multiple_choice', 'easy', 'Tuples are immutable sequences, so a tuple containing only hashable items is itself hashable and valid as a dict key, unlike lists, sets, or dicts.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000102', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000101', 'What happens when a nested list created via a = [[0] * 3] * 2 executes a[0][1] = 9 in Python?', 'multiple_choice', 'medium', 'Multiplying a list containing a mutable list duplicates references to the exact same inner list object, so mutating a[0][1] updates both a[0] and a[1].', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000103', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000101', 'What is the output of t = (1, [2, 3]); t[1].append(4); print(t) in Python 3?', 'multiple_choice', 'medium', 'Although a tuple cannot rebind its slots, mutating a mutable list referenced inside slot t[1] succeeds in-place, yielding (1, [2, 3, 4]).', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000104', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000101', 'Why does copy.copy(obj) differ from copy.deepcopy(obj) when duplicating a dictionary whose values are lists?', 'multiple_choice', 'hard', 'A shallow copy allocates a new outer dictionary that still shares references to the original inner list objects, whereas deepcopy recursively clones all nested mutable objects.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000105', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000102', 'In Python''s LEGB name resolution order, what does the letter E stand for?', 'multiple_choice', 'easy', 'LEGB stands for Local, Enclosing, Global, and Built-in scopes, checked sequentially when resolving variable names.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000106', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000102', 'Why is using a mutable default argument like def add_item(x, buf=[]): considered a classic Python pitfall?', 'multiple_choice', 'medium', 'Default argument expressions are evaluated once when the def statement executes, so all calls omitting buf share and mutate the same list instance.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000107', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000102', 'Which keyword allows an inner nested function in Python 3 to rebind a variable defined in its enclosing non-global function scope?', 'multiple_choice', 'medium', 'The nonlocal statement binds a variable name to the nearest enclosing function scope rather than creating a local variable or jumping to module globals.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000108', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000102', 'When building closures inside a loop via funcs = [lambda: i for i in range(3)], why do all calls return 2 unless captured via a default parameter?', 'multiple_choice', 'hard', 'Python closures are late-binding: the free variable i is looked up in the loop scope when the lambda is called, after the loop finished at i = 2.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000109', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000103', 'Which two dunder methods must an object implement to satisfy Python''s full iterator protocol?', 'multiple_choice', 'easy', 'An iterator implements __iter__ (returning self) and __next__ (returning the next value or raising StopIteration).', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000110', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000103', 'What is the primary memory advantage of a generator expression (x*x for x in range(10**7)) over a list comprehension [x*x for x in range(10**7)]?', 'multiple_choice', 'medium', 'A generator computes and yields one item lazily per next() call in O(1) memory, whereas a list comprehension materializes all 10 million elements in RAM immediately.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000111', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000103', 'Inside a Python generator function, what does calling gen.send(value) accomplish after the generator is primed at a yield expression?', 'multiple_choice', 'medium', 'gen.send(value) resumes execution from the suspended yield expression and evaluates that yield expression to value before advancing to the next yield.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000112', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000103', 'In Python 3, what does the yield from subgen() syntax provide beyond a simple for x in subgen(): yield x loop?', 'multiple_choice', 'hard', 'yield from delegates transparently to the subgenerator, forwarding send(), throw(), close(), and propagating the subgenerator''s StopIteration return value.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000113', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000104', 'What does placing @my_decorator immediately above def process(): do in Python?', 'multiple_choice', 'easy', 'Decorator syntax @my_decorator is syntactic sugar for executing process = my_decorator(process) at function definition time.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000114', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000104', 'Why should a wrapper function inside a Python decorator be annotated with @functools.wraps(func)?', 'multiple_choice', 'medium', 'functools.wraps copies metadata such as __name__, __doc__, __annotations__, and __wrapped__ from the original function onto the wrapper.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000115', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000104', 'When stacking @d1 above @d2 above def fn():, in which order are the decorator functions applied and executed?', 'multiple_choice', 'medium', 'Decorators are applied bottom-up: fn = d1(d2(fn)), so d2 wraps fn first and d1''s outer wrapper executes first when fn() is invoked.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000116', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000104', 'How many nested callables are typically defined when implementing a parameterized Python decorator such as @retry(attempts=3)?', 'multiple_choice', 'hard', 'Three levels: the outer factory retry(attempts) returns a decorator function, which takes the target function and returns the final wrapper callable.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000117', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000105', 'What is the main difference between @classmethod and @staticmethod on a Python class?', 'multiple_choice', 'easy', 'A @classmethod receives the class cls automatically as its first argument, whereas a @staticmethod receives neither self nor cls.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000118', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000105', 'Which algorithm does Python 3 use to compute Method Resolution Order (MRO) in multiple inheritance hierarchies?', 'multiple_choice', 'medium', 'Python 3 uses C3 linearization to preserve local precedence order and monotonicity across inheritance graphs.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000119', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000105', 'During Python object instantiation, what is the role of __new__ compared to __init__?', 'multiple_choice', 'medium', '__new__ is a static method that allocates and returns the new instance object, whereas __init__ subsequently initializes attributes on that already-created instance.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000120', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000105', 'Why is defining __slots__ useful in Python classes with millions of small instances?', 'multiple_choice', 'hard', '__slots__ replaces the per-instance __dict__ hash table with fixed-offset descriptors, substantially reducing per-object memory overhead.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000121', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000106', 'When using a with open(path) as f: block in Python, what happens if an exception is raised inside the block?', 'multiple_choice', 'easy', 'Python guarantees that the context manager''s __exit__ method runs and closes the file handle even when an exception interrupts the block.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000122', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000106', 'In a try / except / else / finally statement, when does the else block execute?', 'multiple_choice', 'medium', 'The else block executes only when the try suite completes without raising any exception, before finally runs.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000123', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000106', 'When writing a custom class-based context manager, what effect does returning True from __exit__(self, exc_type, exc_val, exc_tb) have?', 'multiple_choice', 'medium', 'Returning a truthy value from __exit__ suppresses the exception raised inside the with block so execution continues past the with statement.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000124', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000106', 'Why should custom exception classes in Python inherit from Exception rather than BaseException?', 'multiple_choice', 'hard', 'BaseException includes system-exit signals like KeyboardInterrupt and SystemExit; inheriting from Exception ensures standard except Exception: handlers catch application errors cleanly without swallowing interpreter interrupts.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1);

-- ------------------------------------------------------------------------------
-- SKILL_02: OOPs (24 Questions across Topics 201..206)
-- ------------------------------------------------------------------------------

INSERT OR IGNORE INTO questions (id, skill_id, topic_id, question_text, question_type, difficulty, explanation, marks, source_type, verification_status, approved_at, is_active) VALUES
  ('50000000-0000-4000-8000-000000000201', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000201', 'Which object-oriented principle bundles internal state with behavior and restricts direct external mutation through controlled methods?', 'multiple_choice', 'easy', 'Encapsulation protects object invariants by hiding internal fields and exposing validated operations.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000202', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000201', 'How does abstraction differ from encapsulation in software architecture?', 'multiple_choice', 'medium', 'Abstraction models what operations a type exposes to callers while hiding unnecessary complexity, whereas encapsulation enforces access boundaries around internal state.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000203', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000201', 'Why can returning a mutable internal collection directly from a getter break encapsulation even when the field itself is private?', 'multiple_choice', 'medium', 'Returning the raw reference lets external callers mutate the collection directly, bypassing class invariant checks; returning an unmodifiable view or defensive copy prevents this.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000204', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000201', 'When deciding between an abstract base class and a pure interface in strongly typed OOP, when is an abstract class preferable?', 'multiple_choice', 'hard', 'An abstract class is preferable when closely related subclasses share common state fields, constructors, or template-method workflow skeletons.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000205', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000202', 'Which form of polymorphism resolves which method implementation to call at runtime based on the actual object type rather than reference type?', 'multiple_choice', 'easy', 'Runtime polymorphism (dynamic method dispatch / method overriding) selects the concrete subclass override dynamically during execution.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000206', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000202', 'In statically typed OOP languages, can two methods in the same class be overloaded solely by changing their return type while keeping identical parameter lists?', 'multiple_choice', 'medium', 'No; compile-time overload resolution relies on method name and parameter signature (arity/types), because callers can ignore return values.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000207', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000202', 'How do languages like C++ and Java typically implement O(1) dynamic dispatch for virtual methods?', 'multiple_choice', 'medium', 'Each polymorphic class has a virtual method table (vtable) of function pointers, and each instance carries a hidden pointer (vptr) to its class''s vtable.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000208', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000202', 'Why is invoking an overridable virtual method from inside a base class constructor considered hazardous?', 'multiple_choice', 'hard', 'During base constructor execution, the derived class''s fields have not yet been initialized, so a virtual override running at that moment observes uninitialized derived state.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000209', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000203', 'Which relationship best describes composition ("has-a" with exclusive ownership) versus inheritance ("is-a")?', 'multiple_choice', 'easy', 'Inheritance models an "is-a" subtype relationship, whereas composition builds complex objects out of encapsulated collaborator components ("has-a").', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000210', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000203', 'What ambiguity problem arises in multiple inheritance when two parent classes inherit from the same grandparent class?', 'multiple_choice', 'medium', 'The Diamond Problem: the child class could inherit duplicate state copies or conflicting method overrides from the shared ancestor unless resolved via virtual inheritance or C3 MRO.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000211', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000203', 'Why do modern OOP guidelines advise "favor composition over deep inheritance" for code reuse?', 'multiple_choice', 'medium', 'Inheritance exposes superclass internals to subclasses (white-box reuse) creating tight coupling, while composition swaps behaviors at runtime through small interfaces.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000212', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000203', 'In UML and OOP lifecycle modeling, how does composition differ from aggregation?', 'multiple_choice', 'hard', 'In composition, the child component''s lifetime is strictly tied to the owning parent container, whereas in aggregation, the referenced part can outlive the parent.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000213', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000204', 'What does the Open-Closed Principle (O in SOLID) mandate for software entities?', 'multiple_choice', 'easy', 'Modules should be open for extension (adding new behavior via new implementations) but closed for modification of existing tested source code.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000214', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000204', 'Why does having Square inherit from a mutable Rectangle (with independent setWidth and setHeight) violate the Liskov Substitution Principle?', 'multiple_choice', 'medium', 'Callers expecting a Rectangle to preserve height when setWidth is called experience broken postconditions when given a Square, making Square non-substitutable.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000215', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000204', 'What problem does the Interface Segregation Principle (ISP) prevent?', 'multiple_choice', 'medium', 'ISP prevents "fat" interfaces from forcing implementing classes to provide stub or UnsupportedOperation methods for capabilities they do not use.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000216', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000204', 'According to the Dependency Inversion Principle (DIP), how should high-level business policy classes relate to low-level database or HTTP drivers?', 'multiple_choice', 'hard', 'Both high-level policy modules and low-level infrastructure implementations should depend on shared abstractions/interfaces owned by the high-level domain.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000217', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000205', 'Which Gang of Four design pattern defines a family of interchangeable algorithms and lets a context object swap them dynamically at runtime?', 'multiple_choice', 'easy', 'The Strategy pattern encapsulates each algorithm behind a common interface so behavior can be swapped without modifying the client context.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000218', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000205', 'Which behavioral pattern establishes a one-to-many subscription dependency so dependent listeners are notified automatically when a subject changes state?', 'multiple_choice', 'medium', 'The Observer pattern decouples event publishers (subjects) from subscribers (observers) so multiple views or handlers react to state updates.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000219', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000205', 'How does the Decorator pattern differ structurally from the Adapter pattern?', 'multiple_choice', 'medium', 'Decorator wraps an object while preserving the same interface to layer extra responsibilities, whereas Adapter converts an incompatible interface into the interface a client expects.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000220', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000205', 'Why is the traditional global Singleton pattern often discouraged in unit-tested, multi-threaded applications?', 'multiple_choice', 'hard', 'Singletons introduce hidden global mutable state that leaks across tests, obscures dependencies, and requires careful thread-safe initialization or locking.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000221', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000206', 'Which combination of architectural properties makes a codebase easiest to maintain, test, and evolve?', 'multiple_choice', 'easy', 'High cohesion (elements inside a module belong together for one clear purpose) paired with loose coupling (minimal cross-module dependency).', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000222', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000206', 'Why is constructor-based Dependency Injection generally preferred over field/setter injection for mandatory collaborators?', 'multiple_choice', 'medium', 'Constructor injection guarantees the object is created in a valid, fully initialized state, supports immutable fields, and makes dependencies explicit.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000223', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000206', 'What coupling anti-pattern does the Law of Demeter ("don''t talk to strangers") warn against?', 'multiple_choice', 'medium', 'Long method-call chains like order.getCustomer().getWallet().charge() couple the caller to internal object graphs of distant collaborators.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000224', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000206', 'Among traditional software engineering coupling levels, why is "content coupling" worse than "data coupling"?', 'multiple_choice', 'hard', 'Content coupling directly reads or alters another module''s internal variables or control flow, whereas data coupling exchanges only explicit primitive/value arguments via clean signatures.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1);

-- Options for SKILL_01 & SKILL_02 (48 questions x 4 = 192 options)
INSERT OR IGNORE INTO question_options (id, question_id, option_label, option_text, is_correct, display_order) VALUES
  ('51000000-0000-4000-8000-000000001011', '50000000-0000-4000-8000-000000000101', 'A', 'list', 0, 1),
  ('51000000-0000-4000-8000-000000001012', '50000000-0000-4000-8000-000000000101', 'B', 'tuple', 1, 2),
  ('51000000-0000-4000-8000-000000001013', '50000000-0000-4000-8000-000000000101', 'C', 'set', 0, 3),
  ('51000000-0000-4000-8000-000000001014', '50000000-0000-4000-8000-000000000101', 'D', 'bytearray', 0, 4),

  ('51000000-0000-4000-8000-000000001021', '50000000-0000-4000-8000-000000000102', 'A', 'Only a[0] becomes [0, 9, 0]', 0, 1),
  ('51000000-0000-4000-8000-000000001022', '50000000-0000-4000-8000-000000000102', 'B', 'Python raises TypeError because multiplied lists are immutable', 0, 2),
  ('51000000-0000-4000-8000-000000001023', '50000000-0000-4000-8000-000000000102', 'C', 'Both a[0] and a[1] become [0, 9, 0] due to shared list reference', 1, 3),
  ('51000000-0000-4000-8000-000000001024', '50000000-0000-4000-8000-000000000102', 'D', 'a becomes [0, 9, 0, 0, 0, 0]', 0, 4),

  ('51000000-0000-4000-8000-000000001031', '50000000-0000-4000-8000-000000000103', 'A', 'Prints (1, [2, 3, 4]) because the nested list is mutated in-place', 1, 1),
  ('51000000-0000-4000-8000-000000001032', '50000000-0000-4000-8000-000000000103', 'B', 'Raises TypeError because tuples forbid any nested mutation', 0, 2),
  ('51000000-0000-4000-8000-000000001033', '50000000-0000-4000-8000-000000000103', 'C', 'Prints (1, [2, 3]) because append returns a discarded copy', 0, 3),
  ('51000000-0000-4000-8000-000000001034', '50000000-0000-4000-8000-000000000103', 'D', 'Raises AttributeError because tuples have no append method', 0, 4),

  ('51000000-0000-4000-8000-000000001041', '50000000-0000-4000-8000-000000000104', 'A', 'copy.copy returns the exact same outer dict identity (is True)', 0, 1),
  ('51000000-0000-4000-8000-000000001042', '50000000-0000-4000-8000-000000000104', 'B', 'copy.copy clones only top-level keys while sharing nested list references', 1, 2),
  ('51000000-0000-4000-8000-000000001043', '50000000-0000-4000-8000-000000000104', 'C', 'copy.deepcopy converts all nested lists into tuples', 0, 3),
  ('51000000-0000-4000-8000-000000001044', '50000000-0000-4000-8000-000000000104', 'D', 'There is no difference for dictionaries containing lists', 0, 4),

  ('51000000-0000-4000-8000-000000001051', '50000000-0000-4000-8000-000000000105', 'A', 'External module scope', 0, 1),
  ('51000000-0000-4000-8000-000000001052', '50000000-0000-4000-8000-000000000105', 'B', 'Execution thread scope', 0, 2),
  ('51000000-0000-4000-8000-000000001053', '50000000-0000-4000-8000-000000000105', 'C', 'Exception handler scope', 0, 3),
  ('51000000-0000-4000-8000-000000001054', '50000000-0000-4000-8000-000000000105', 'D', 'Enclosing function scope', 1, 4),

  ('51000000-0000-4000-8000-000000001061', '50000000-0000-4000-8000-000000000106', 'A', 'Python syntax forbids default list arguments and throws SyntaxError', 0, 1),
  ('51000000-0000-4000-8000-000000001062', '50000000-0000-4000-8000-000000000106', 'B', 'The default list is created once at function definition time and shared across calls', 1, 2),
  ('51000000-0000-4000-8000-000000001063', '50000000-0000-4000-8000-000000000106', 'C', 'It forces buf to become a global variable', 0, 3),
  ('51000000-0000-4000-8000-000000001064', '50000000-0000-4000-8000-000000000106', 'D', 'It silently freezes buf into an immutable tuple', 0, 4),

  ('51000000-0000-4000-8000-000000001071', '50000000-0000-4000-8000-000000000107', 'A', 'nonlocal', 1, 1),
  ('51000000-0000-4000-8000-000000001072', '50000000-0000-4000-8000-000000000107', 'B', 'outer', 0, 2),
  ('51000000-0000-4000-8000-000000001073', '50000000-0000-4000-8000-000000000107', 'C', 'global', 0, 3),
  ('51000000-0000-4000-8000-000000001074', '50000000-0000-4000-8000-000000000107', 'D', 'enclosing', 0, 4),

  ('51000000-0000-4000-8000-000000001081', '50000000-0000-4000-8000-000000000108', 'A', 'List comprehensions execute lambdas eagerly in reverse order', 0, 1),
  ('51000000-0000-4000-8000-000000001082', '50000000-0000-4000-8000-000000000108', 'B', 'Lambdas cannot access integer loop counters', 0, 2),
  ('51000000-0000-4000-8000-000000001083', '50000000-0000-4000-8000-000000000108', 'C', 'Late-binding closures look up i at call time when the loop has already reached 2', 1, 3),
  ('51000000-0000-4000-8000-000000001084', '50000000-0000-4000-8000-000000000108', 'D', 'Python deduplicates identical lambda objects into the last element', 0, 4),

  ('51000000-0000-4000-8000-000000001091', '50000000-0000-4000-8000-000000000109', 'A', '__getitem__ and __len__', 0, 1),
  ('51000000-0000-4000-8000-000000001092', '50000000-0000-4000-8000-000000000109', 'B', '__enter__ and __exit__', 0, 2),
  ('51000000-0000-4000-8000-000000001093', '50000000-0000-4000-8000-000000000109', 'C', '__call__ and __repr__', 0, 3),
  ('51000000-0000-4000-8000-000000001094', '50000000-0000-4000-8000-000000000109', 'D', '__iter__ and __next__', 1, 4),

  ('51000000-0000-4000-8000-000000001101', '50000000-0000-4000-8000-000000000110', 'A', 'The generator produces values lazily one by one in O(1) auxiliary memory', 1, 1),
  ('51000000-0000-4000-8000-000000001102', '50000000-0000-4000-8000-000000000110', 'B', 'The generator compresses integers onto disk automatically', 0, 2),
  ('51000000-0000-4000-8000-000000001103', '50000000-0000-4000-8000-000000000110', 'C', 'The generator supports O(1) random indexing like gen[5000]', 0, 3),
  ('51000000-0000-4000-8000-000000001104', '50000000-0000-4000-8000-000000000110', 'D', 'There is no memory difference because range creates all objects lazily', 0, 4),

  ('51000000-0000-4000-8000-000000001111', '50000000-0000-4000-8000-000000000111', 'A', 'Terminates the generator immediately like return', 0, 1),
  ('51000000-0000-4000-8000-000000001112', '50000000-0000-4000-8000-000000000111', 'B', 'Resumes the generator and assigns value as the result of the paused yield expression', 1, 2),
  ('51000000-0000-4000-8000-000000001113', '50000000-0000-4000-8000-000000000111', 'C', 'Appends value to the end of the generator''s output stream', 0, 3),
  ('51000000-0000-4000-8000-000000001114', '50000000-0000-4000-8000-000000000111', 'D', 'Resets the generator back to its first line', 0, 4),

  ('51000000-0000-4000-8000-000000001121', '50000000-0000-4000-8000-000000000112', 'A', 'It runs the subgenerator in a separate OS thread', 0, 1),
  ('51000000-0000-4000-8000-000000001122', '50000000-0000-4000-8000-000000000112', 'B', 'It caches every yielded value for reuse across loops', 0, 2),
  ('51000000-0000-4000-8000-000000001123', '50000000-0000-4000-8000-000000000112', 'C', 'It establishes a transparent bidirectional channel forwarding send/throw/close and returning the subgenerator''s return value', 1, 3),
  ('51000000-0000-4000-8000-000000001124', '50000000-0000-4000-8000-000000000112', 'D', 'It converts a generator into a standard Python list', 0, 4),

  ('51000000-0000-4000-8000-000000001131', '50000000-0000-4000-8000-000000000113', 'A', 'Rebinds process = my_decorator(process) at definition time', 1, 1),
  ('51000000-0000-4000-8000-000000001132', '50000000-0000-4000-8000-000000000113', 'B', 'Calls my_decorator after process() returns', 0, 2),
  ('51000000-0000-4000-8000-000000001133', '50000000-0000-4000-8000-000000000113', 'C', 'Converts process into an asynchronous coroutine', 0, 3),
  ('51000000-0000-4000-8000-000000001134', '50000000-0000-4000-8000-000000000113', 'D', 'Marks process as private to the current module', 0, 4),

  ('51000000-0000-4000-8000-000000001141', '50000000-0000-4000-8000-000000000114', 'A', 'It makes the decorated function run twice as fast', 0, 1),
  ('51000000-0000-4000-8000-000000001142', '50000000-0000-4000-8000-000000000114', 'B', 'It preserves the original function''s __name__, __doc__, and metadata on the wrapper', 1, 2),
  ('51000000-0000-4000-8000-000000001143', '50000000-0000-4000-8000-000000000114', 'C', 'It prevents recursive calls inside the wrapper', 0, 3),
  ('51000000-0000-4000-8000-000000001144', '50000000-0000-4000-8000-000000000114', 'D', 'It automatically memoizes return values of func', 0, 4),

  ('51000000-0000-4000-8000-000000001151', '50000000-0000-4000-8000-000000000115', 'A', 'Applied top-down (d2(d1(fn)))', 0, 1),
  ('51000000-0000-4000-8000-000000001152', '50000000-0000-4000-8000-000000000115', 'B', 'Applied in random order depending on module import', 0, 2),
  ('51000000-0000-4000-8000-000000001153', '50000000-0000-4000-8000-000000000115', 'C', 'Applied bottom-up (d1(d2(fn))), so d1''s wrapper executes outermost at call time', 1, 3),
  ('51000000-0000-4000-8000-000000001154', '50000000-0000-4000-8000-000000000115', 'D', 'Only d1 is applied; d2 is ignored', 0, 4),

  ('51000000-0000-4000-8000-000000001161', '50000000-0000-4000-8000-000000000116', 'A', 'One function', 0, 1),
  ('51000000-0000-4000-8000-000000001162', '50000000-0000-4000-8000-000000000116', 'B', 'Two nested functions', 0, 2),
  ('51000000-0000-4000-8000-000000001163', '50000000-0000-4000-8000-000000000116', 'C', 'Four nested functions', 0, 3),
  ('51000000-0000-4000-8000-000000001164', '50000000-0000-4000-8000-000000000116', 'D', 'Three nested callables (argument factory -> decorator -> call wrapper)', 1, 4),

  ('51000000-0000-4000-8000-000000001171', '50000000-0000-4000-8000-000000000117', 'A', '@classmethod receives cls automatically while @staticmethod receives neither self nor cls', 1, 1),
  ('51000000-0000-4000-8000-000000001172', '50000000-0000-4000-8000-000000000117', 'B', '@staticmethod can mutate instance self while @classmethod cannot', 0, 2),
  ('51000000-0000-4000-8000-000000001173', '50000000-0000-4000-8000-000000000117', 'C', '@classmethod cannot be inherited by subclasses', 0, 3),
  ('51000000-0000-4000-8000-000000001174', '50000000-0000-4000-8000-000000000117', 'D', '@staticmethod can only be called inside __init__', 0, 4),

  ('51000000-0000-4000-8000-000000001181', '50000000-0000-4000-8000-000000000118', 'A', 'Breadth-first traversal', 0, 1),
  ('51000000-0000-4000-8000-000000001182', '50000000-0000-4000-8000-000000000118', 'B', 'C3 linearization', 1, 2),
  ('51000000-0000-4000-8000-000000001183', '50000000-0000-4000-8000-000000000118', 'C', 'Alphabetical class-name sorting', 0, 3),
  ('51000000-0000-4000-8000-000000001184', '50000000-0000-4000-8000-000000000118', 'D', 'Right-to-left depth-first search', 0, 4),

  ('51000000-0000-4000-8000-000000001191', '50000000-0000-4000-8000-000000000119', 'A', '__init__ allocates memory and __new__ cleans it up on garbage collection', 0, 1),
  ('51000000-0000-4000-8000-000000001192', '50000000-0000-4000-8000-000000000119', 'B', 'They are exact aliases in Python 3', 0, 2),
  ('51000000-0000-4000-8000-000000001193', '50000000-0000-4000-8000-000000000119', 'C', '__new__ creates and returns the instance before __init__ initializes its state', 1, 3),
  ('51000000-0000-4000-8000-000000001194', '50000000-0000-4000-8000-000000000119', 'D', '__new__ runs only for abstract classes', 0, 4),

  ('51000000-0000-4000-8000-000000001201', '50000000-0000-4000-8000-000000000120', 'A', 'It enables automatic multi-core parallelism across methods', 0, 1),
  ('51000000-0000-4000-8000-000000001202', '50000000-0000-4000-8000-000000000120', 'B', 'It converts all methods into C extensions', 0, 2),
  ('51000000-0000-4000-8000-000000001203', '50000000-0000-4000-8000-000000000120', 'C', 'It bypasses garbage collection completely', 0, 3),
  ('51000000-0000-4000-8000-000000001204', '50000000-0000-4000-8000-000000000120', 'D', 'It eliminates per-instance __dict__ dictionaries in favor of fixed attribute slots, saving memory', 1, 4),

  ('51000000-0000-4000-8000-000000001211', '50000000-0000-4000-8000-000000000121', 'A', '__exit__ runs automatically and closes the file even when an exception occurs', 1, 1),
  ('51000000-0000-4000-8000-000000001212', '50000000-0000-4000-8000-000000000121', 'B', 'The file remains open until the program terminates', 0, 2),
  ('51000000-0000-4000-8000-000000001213', '50000000-0000-4000-8000-000000000121', 'C', 'The with block silently swallows every exception', 0, 3),
  ('51000000-0000-4000-8000-000000001214', '50000000-0000-4000-8000-000000000121', 'D', 'Python automatically deletes the file on disk', 0, 4),

  ('51000000-0000-4000-8000-000000001221', '50000000-0000-4000-8000-000000000122', 'A', 'Only when an exception was caught in except', 0, 1),
  ('51000000-0000-4000-8000-000000001222', '50000000-0000-4000-8000-000000000122', 'B', 'Only when no exception was raised in the try block', 1, 2),
  ('51000000-0000-4000-8000-000000001223', '50000000-0000-4000-8000-000000000122', 'C', 'Always, regardless of exceptions', 0, 3),
  ('51000000-0000-4000-8000-000000001224', '50000000-0000-4000-8000-000000000122', 'D', 'Only if finally is omitted', 0, 4),

  ('51000000-0000-4000-8000-000000001231', '50000000-0000-4000-8000-000000000123', 'A', 'Re-raises the exception immediately with a new traceback', 0, 1),
  ('51000000-0000-4000-8000-000000001232', '50000000-0000-4000-8000-000000000123', 'B', 'Aborts the Python interpreter process', 0, 2),
  ('51000000-0000-4000-8000-000000001233', '50000000-0000-4000-8000-000000000123', 'C', 'Suppresses the raised exception so execution continues after the with block', 1, 3),
  ('51000000-0000-4000-8000-000000001234', '50000000-0000-4000-8000-000000000123', 'D', 'Retries the with block body once', 0, 4),

  ('51000000-0000-4000-8000-000000001241', '50000000-0000-4000-8000-000000000124', 'A', 'BaseException cannot accept a message string', 0, 1),
  ('51000000-0000-4000-8000-000000001242', '50000000-0000-4000-8000-000000000124', 'B', 'Exception automatically logs tracebacks to syslog', 0, 2),
  ('51000000-0000-4000-8000-000000001243', '50000000-0000-4000-8000-000000000124', 'C', 'BaseException subclasses cannot be caught with except', 0, 3),
  ('51000000-0000-4000-8000-000000001244', '50000000-0000-4000-8000-000000000124', 'D', 'BaseException is reserved for interpreter exit signals; application errors belong under Exception', 1, 4),

  ('51000000-0000-4000-8000-000000002011', '50000000-0000-4000-8000-000000000201', 'A', 'Encapsulation', 1, 1),
  ('51000000-0000-4000-8000-000000002012', '50000000-0000-4000-8000-000000000201', 'B', 'Dynamic binding', 0, 2),
  ('51000000-0000-4000-8000-000000002013', '50000000-0000-4000-8000-000000000201', 'C', 'Operator overloading', 0, 3),
  ('51000000-0000-4000-8000-000000002014', '50000000-0000-4000-8000-000000000201', 'D', 'Multiple inheritance', 0, 4),

  ('51000000-0000-4000-8000-000000002021', '50000000-0000-4000-8000-000000000202', 'A', 'Encapsulation hides network requests while abstraction hashes passwords', 0, 1),
  ('51000000-0000-4000-8000-000000002022', '50000000-0000-4000-8000-000000000202', 'B', 'Abstraction exposes high-level contracts while hiding implementation details; encapsulation guards internal state access', 1, 2),
  ('51000000-0000-4000-8000-000000002023', '50000000-0000-4000-8000-000000000202', 'C', 'Abstraction only exists in functional programming', 0, 3),
  ('51000000-0000-4000-8000-000000002024', '50000000-0000-4000-8000-000000000202', 'D', 'They are strictly identical synonyms', 0, 4),

  ('51000000-0000-4000-8000-000000002031', '50000000-0000-4000-8000-000000000203', 'A', 'Because getters cannot return reference types in OOP', 0, 1),
  ('51000000-0000-4000-8000-000000002032', '50000000-0000-4000-8000-000000000203', 'B', 'Because private fields are automatically garbage collected', 0, 2),
  ('51000000-0000-4000-8000-000000002033', '50000000-0000-4000-8000-000000000203', 'C', 'Because external code holding the returned reference can mutate the internal collection bypassing validation', 1, 3),
  ('51000000-0000-4000-8000-000000002034', '50000000-0000-4000-8000-000000000203', 'D', 'Because getters trigger copy-on-write locks', 0, 4),

  ('51000000-0000-4000-8000-000000002041', '50000000-0000-4000-8000-000000000204', 'A', 'When unrelated classes need to adopt an optional capability trait', 0, 1),
  ('51000000-0000-4000-8000-000000002042', '50000000-0000-4000-8000-000000000204', 'B', 'When multiple inheritance of state is required across unrelated hierarchies', 0, 2),
  ('51000000-0000-4000-8000-000000002043', '50000000-0000-4000-8000-000000000204', 'C', 'When interfaces are unavailable in the language', 0, 3),
  ('51000000-0000-4000-8000-000000002044', '50000000-0000-4000-8000-000000000204', 'D', 'When closely related subclasses share common state fields, constructors, or template logic', 1, 4),

  ('51000000-0000-4000-8000-000000002051', '50000000-0000-4000-8000-000000000205', 'A', 'Runtime polymorphism (method overriding / dynamic dispatch)', 1, 1),
  ('51000000-0000-4000-8000-000000002052', '50000000-0000-4000-8000-000000000205', 'B', 'Compile-time macro expansion', 0, 2),
  ('51000000-0000-4000-8000-000000002053', '50000000-0000-4000-8000-000000000205', 'C', 'Static method shadowing', 0, 3),
  ('51000000-0000-4000-8000-000000002054', '50000000-0000-4000-8000-000000000205', 'D', 'Constructor chaining', 0, 4),

  ('51000000-0000-4000-8000-000000002061', '50000000-0000-4000-8000-000000000206', 'A', 'Yes, whenever return types are primitive vs object', 0, 1),
  ('51000000-0000-4000-8000-000000002062', '50000000-0000-4000-8000-000000000206', 'B', 'No, overload resolution requires differing parameter lists because call sites can ignore return types', 1, 2),
  ('51000000-0000-4000-8000-000000002063', '50000000-0000-4000-8000-000000000206', 'C', 'Yes, if both methods are marked virtual', 0, 3),
  ('51000000-0000-4000-8000-000000002064', '50000000-0000-4000-8000-000000000206', 'D', 'Yes, if one method is private and one is public', 0, 4),

  ('51000000-0000-4000-8000-000000002071', '50000000-0000-4000-8000-000000000207', 'A', 'Scanning every loaded class string name linearly at runtime', 0, 1),
  ('51000000-0000-4000-8000-000000002072', '50000000-0000-4000-8000-000000000207', 'B', 'Recompiling the caller method on every invocation', 0, 2),
  ('51000000-0000-4000-8000-000000002073', '50000000-0000-4000-8000-000000000207', 'C', 'Per-class virtual method tables (vtables) referenced via each instance''s vptr', 1, 3),
  ('51000000-0000-4000-8000-000000002074', '50000000-0000-4000-8000-000000000207', 'D', 'Static inlining by the linker before execution', 0, 4),

  ('51000000-0000-4000-8000-000000002081', '50000000-0000-4000-8000-000000000208', 'A', 'Virtual methods cannot be compiled inside base classes', 0, 1),
  ('51000000-0000-4000-8000-000000002082', '50000000-0000-4000-8000-000000000208', 'B', 'Constructors execute in parallel across inheritance trees', 0, 2),
  ('51000000-0000-4000-8000-000000002083', '50000000-0000-4000-8000-000000000208', 'C', 'It forces the garbage collector to finalize the subclass prematurely', 0, 3),
  ('51000000-0000-4000-8000-000000002084', '50000000-0000-4000-8000-000000000208', 'D', 'Derived subclass fields are not yet initialized when the overridden method executes', 1, 4),

  ('51000000-0000-4000-8000-000000002091', '50000000-0000-4000-8000-000000000209', 'A', 'Composition models a "has-a" relationship whereas inheritance models an "is-a" specialization', 1, 1),
  ('51000000-0000-4000-8000-000000002092', '50000000-0000-4000-8000-000000000209', 'B', 'Composition models "is-a" whereas inheritance models "has-a"', 0, 2),
  ('51000000-0000-4000-8000-000000002093', '50000000-0000-4000-8000-000000000209', 'C', 'Composition disallows polymorphism', 0, 3),
  ('51000000-0000-4000-8000-000000002094', '50000000-0000-4000-8000-000000000209', 'D', 'Inheritance is strictly faster at compile time because it omits constructors', 0, 4),

  ('51000000-0000-4000-8000-000000002101', '50000000-0000-4000-8000-000000000210', 'A', 'Liskov paradox', 0, 1),
  ('51000000-0000-4000-8000-000000002102', '50000000-0000-4000-8000-000000000210', 'B', 'The Diamond Problem', 1, 2),
  ('51000000-0000-4000-8000-000000002103', '50000000-0000-4000-8000-000000000210', 'C', 'Circular dependency deadlock', 0, 3),
  ('51000000-0000-4000-8000-000000002104', '50000000-0000-4000-8000-000000000210', 'D', 'Singleton collision', 0, 4),

  ('51000000-0000-4000-8000-000000002111', '50000000-0000-4000-8000-000000000211', 'A', 'Because compilers cannot optimize virtual inheritance beyond two levels', 0, 1),
  ('51000000-0000-4000-8000-000000002112', '50000000-0000-4000-8000-000000000211', 'B', 'Because composition prohibits interfaces', 0, 2),
  ('51000000-0000-4000-8000-000000002113', '50000000-0000-4000-8000-000000000211', 'C', 'Because inheritance creates tight coupling to base internals while composition allows runtime swapping via clean contracts', 1, 3),
  ('51000000-0000-4000-8000-000000002114', '50000000-0000-4000-8000-000000000211', 'D', 'Because inherited classes cannot contain private methods', 0, 4),

  ('51000000-0000-4000-8000-000000002121', '50000000-0000-4000-8000-000000000212', 'A', 'Composition requires inheritance whereas aggregation forbids it', 0, 1),
  ('51000000-0000-4000-8000-000000002122', '50000000-0000-4000-8000-000000000212', 'B', 'Aggregation applies only to primitive types', 0, 2),
  ('51000000-0000-4000-8000-000000002123', '50000000-0000-4000-8000-000000000212', 'C', 'They have identical ownership semantics', 0, 3),
  ('51000000-0000-4000-8000-000000002124', '50000000-0000-4000-8000-000000000212', 'D', 'Composition implies exclusive lifetime ownership by the parent, while aggregated parts can exist independently', 1, 4),

  ('51000000-0000-4000-8000-000000002131', '50000000-0000-4000-8000-000000000213', 'A', 'Open for extension, closed for modification', 1, 1),
  ('51000000-0000-4000-8000-000000002132', '50000000-0000-4000-8000-000000000213', 'B', 'Open for direct field edits, closed to subclassing', 0, 2),
  ('51000000-0000-4000-8000-000000002133', '50000000-0000-4000-8000-000000000213', 'C', 'Only one class per file', 0, 3),
  ('51000000-0000-4000-8000-000000002134', '50000000-0000-4000-8000-000000000213', 'D', 'All classes must be marked final', 0, 4),

  ('51000000-0000-4000-8000-000000002141', '50000000-0000-4000-8000-000000000214', 'A', 'Because a Square has four corners while a Rectangle has fewer', 0, 1),
  ('51000000-0000-4000-8000-000000002142', '50000000-0000-4000-8000-000000000214', 'B', 'Because mutating Square width unexpectedly changes height, breaking Rectangle behavioral contracts', 1, 2),
  ('51000000-0000-4000-8000-000000002143', '50000000-0000-4000-8000-000000000214', 'C', 'Because Rectangle cannot define an area() method', 0, 3),
  ('51000000-0000-4000-8000-000000002144', '50000000-0000-4000-8000-000000000214', 'D', 'Because subclasses are forbidden from overriding setters', 0, 4),

  ('51000000-0000-4000-8000-000000002151', '50000000-0000-4000-8000-000000000215', 'A', 'Memory leaks caused by weak references', 0, 1),
  ('51000000-0000-4000-8000-000000002152', '50000000-0000-4000-8000-000000000215', 'B', 'Missing constructors on data classes', 0, 2),
  ('51000000-0000-4000-8000-000000002153', '50000000-0000-4000-8000-000000000215', 'C', 'Forcing clients/implementers to depend on bloated interfaces containing unused methods', 1, 3),
  ('51000000-0000-4000-8000-000000002154', '50000000-0000-4000-8000-000000000215', 'D', 'Using more than one class in a module', 0, 4),

  ('51000000-0000-4000-8000-000000002161', '50000000-0000-4000-8000-000000000216', 'A', 'High-level policy should inherit directly from the concrete SQL driver', 0, 1),
  ('51000000-0000-4000-8000-000000002162', '50000000-0000-4000-8000-000000000216', 'B', 'Low-level drivers must instantiate domain controllers globally', 0, 2),
  ('51000000-0000-4000-8000-000000002163', '50000000-0000-4000-8000-000000000216', 'C', 'Concrete drivers should define the UI components', 0, 3),
  ('51000000-0000-4000-8000-000000002164', '50000000-0000-4000-8000-000000000216', 'D', 'Both high-level policy and low-level details should depend upon domain-owned abstractions', 1, 4),

  ('51000000-0000-4000-8000-000000002171', '50000000-0000-4000-8000-000000000217', 'A', 'Strategy', 1, 1),
  ('51000000-0000-4000-8000-000000002172', '50000000-0000-4000-8000-000000000217', 'B', 'Singleton', 0, 2),
  ('51000000-0000-4000-8000-000000002173', '50000000-0000-4000-8000-000000000217', 'C', 'Prototype', 0, 3),
  ('51000000-0000-4000-8000-000000002174', '50000000-0000-4000-8000-000000000217', 'D', 'Flyweight', 0, 4),

  ('51000000-0000-4000-8000-000000002181', '50000000-0000-4000-8000-000000000218', 'A', 'Builder', 0, 1),
  ('51000000-0000-4000-8000-000000002182', '50000000-0000-4000-8000-000000000218', 'B', 'Observer', 1, 2),
  ('51000000-0000-4000-8000-000000002183', '50000000-0000-4000-8000-000000000218', 'C', 'Bridge', 0, 3),
  ('51000000-0000-4000-8000-000000002184', '50000000-0000-4000-8000-000000000218', 'D', 'Memento', 0, 4),

  ('51000000-0000-4000-8000-000000002191', '50000000-0000-4000-8000-000000000219', 'A', 'Adapter is creational while Decorator is a database schema pattern', 0, 1),
  ('51000000-0000-4000-8000-000000002192', '50000000-0000-4000-8000-000000000219', 'B', 'Decorator only applies to static functions', 0, 2),
  ('51000000-0000-4000-8000-000000002193', '50000000-0000-4000-8000-000000000219', 'C', 'Decorator enhances behavior while keeping the same interface; Adapter translates an incompatible interface to an expected one', 1, 3),
  ('51000000-0000-4000-8000-000000002194', '50000000-0000-4000-8000-000000000219', 'D', 'Adapter forbids composition', 0, 4),

  ('51000000-0000-4000-8000-000000002201', '50000000-0000-4000-8000-000000000220', 'A', 'Because Singletons cannot declare public methods', 0, 1),
  ('51000000-0000-4000-8000-000000002202', '50000000-0000-4000-8000-000000000220', 'B', 'Because Singletons fail to compile with inheritance', 0, 2),
  ('51000000-0000-4000-8000-000000002203', '50000000-0000-4000-8000-000000000220', 'C', 'Because Singletons consume twice the disk space of factories', 0, 3),
  ('51000000-0000-4000-8000-000000002204', '50000000-0000-4000-8000-000000000220', 'D', 'Because they create hidden global mutable state that couples tests and hinders isolation/mocking', 1, 4),

  ('51000000-0000-4000-8000-000000002211', '50000000-0000-4000-8000-000000000221', 'A', 'High cohesion and loose coupling', 1, 1),
  ('51000000-0000-4000-8000-000000002212', '50000000-0000-4000-8000-000000000221', 'B', 'Low cohesion and tight coupling', 0, 2),
  ('51000000-0000-4000-8000-000000002213', '50000000-0000-4000-8000-000000000221', 'C', 'Zero cohesion and global coupling', 0, 3),
  ('51000000-0000-4000-8000-000000002214', '50000000-0000-4000-8000-000000000221', 'D', 'High coupling and low encapsulation', 0, 4),

  ('51000000-0000-4000-8000-000000002221', '50000000-0000-4000-8000-000000000222', 'A', 'Because setter injection cannot pass interfaces', 0, 1),
  ('51000000-0000-4000-8000-000000002222', '50000000-0000-4000-8000-000000000222', 'B', 'Because constructor injection enforces complete valid initialization and makes dependencies explicit', 1, 2),
  ('51000000-0000-4000-8000-000000002223', '50000000-0000-4000-8000-000000000222', 'C', 'Because constructors execute without allocating heap memory', 0, 3),
  ('51000000-0000-4000-8000-000000002224', '50000000-0000-4000-8000-000000000222', 'D', 'Because constructor injection skips unit tests automatically', 0, 4),

  ('51000000-0000-4000-8000-000000002231', '50000000-0000-4000-8000-000000000223', 'A', 'Calling helper functions inside the same class', 0, 1),
  ('51000000-0000-4000-8000-000000002232', '50000000-0000-4000-8000-000000000223', 'B', 'Returning boolean flags from validation methods', 0, 2),
  ('51000000-0000-4000-8000-000000002233', '50000000-0000-4000-8000-000000000223', 'C', 'Chained navigation through internal nested objects ("train wrecks") coupling callers to deep object graphs', 1, 3),
  ('51000000-0000-4000-8000-000000002234', '50000000-0000-4000-8000-000000000223', 'D', 'Using pure functions instead of methods', 0, 4),

  ('51000000-0000-4000-8000-000000002241', '50000000-0000-4000-8000-000000000224', 'A', 'Content coupling passes too many parameters in a signature', 0, 1),
  ('51000000-0000-4000-8000-000000002242', '50000000-0000-4000-8000-000000000224', 'B', 'Data coupling relies on global memory locks', 0, 2),
  ('51000000-0000-4000-8000-000000002243', '50000000-0000-4000-8000-000000000224', 'C', 'They represent the same level of modularity', 0, 3),
  ('51000000-0000-4000-8000-000000002244', '50000000-0000-4000-8000-000000000224', 'D', 'Content coupling mutates or depends directly on another module''s internal implementation rather than explicit parameter data', 1, 4);

-- ------------------------------------------------------------------------------
-- SKILL_03: DATA STRUCTURES (24 Questions across Topics 301..306)
-- ------------------------------------------------------------------------------

INSERT OR IGNORE INTO questions (id, skill_id, topic_id, question_text, question_type, difficulty, explanation, marks, source_type, verification_status, approved_at, is_active) VALUES
  ('50000000-0000-4000-8000-000000000301', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000301', 'Why does accessing arr[i] in a contiguous array take O(1) time regardless of array size?', 'multiple_choice', 'easy', 'Because elements occupy equal-stride contiguous memory, the target address is computed directly via base_address + i * element_size.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000302', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000301', 'Why do dynamic arrays (such as Python list or C++ std::vector) double capacity on reallocation instead of growing by a fixed 1 element?', 'multiple_choice', 'medium', 'Geometric capacity growth ensures append takes O(1) amortized time over N insertions, whereas linear +1 resizing would incur O(N^2) total copy cost.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000303', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000301', 'When finding the longest substring without repeating characters in a string of length N, which technique reduces time complexity from O(N^2) to O(N)?', 'multiple_choice', 'medium', 'A variable-length sliding window paired with a character-index hash map advances the left pointer in O(1) per duplicate encounter.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000304', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000301', 'In the Knuth-Morris-Pratt (KMP) string matching algorithm, what does the LPS (Longest Prefix Suffix) array enable when a mismatch happens?', 'multiple_choice', 'hard', 'The LPS table records the length of the longest proper prefix that is also a suffix, allowing the pattern index to skip re-scanning matched text characters in O(N + M) total time.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000305', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000302', 'What is the time complexity of inserting a new node at the beginning (head) of a singly linked list?', 'multiple_choice', 'easy', 'Prepending creates one node, points its next to the current head, and updates the head pointer in constant O(1) time.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000306', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000302', 'Given only a pointer to an arbitrary non-tail node inside a doubly linked list, why can deletion run in O(1) unlike in a singly linked list?', 'multiple_choice', 'medium', 'A doubly linked node holds a prev pointer, enabling direct rewiring of node.prev.next and node.next.prev without traversing from the head.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000307', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000302', 'How does Floyd''s tortoise-and-hare algorithm detect whether a singly linked list contains a cycle using O(1) auxiliary space?', 'multiple_choice', 'medium', 'A slow pointer advances one node per step while a fast pointer advances two; if a cycle exists, their relative distance closes inside the loop until they meet.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000308', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000302', 'To implement an O(1) get and O(1) put LRU Cache, which combination of data structures is standard?', 'multiple_choice', 'hard', 'A hash map mapping keys to node references combined with a doubly linked list to promote recently accessed nodes and evict the tail in O(1).', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000309', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000303', 'Which access discipline governs a Stack versus a Queue?', 'multiple_choice', 'easy', 'A Stack enforces Last-In, First-Out (LIFO) ordering, whereas a Queue enforces First-In, First-Out (FIFO) ordering.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000310', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000303', 'When implementing a FIFO queue using two stacks (inbox and outbox), what is the amortized time complexity of enqueue and dequeue?', 'multiple_choice', 'medium', 'Each element is pushed to inbox once, transferred to outbox at most once, and popped once, yielding O(1) amortized time per operation.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000311', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000303', 'Why is a monotonic decreasing stack used to compute the "Next Greater Element" for each index in an array in O(N) time?', 'multiple_choice', 'medium', 'Each element is pushed and popped from the stack at most once; popping smaller elements immediately resolves their next greater value.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000312', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000303', 'Which linear data structure enables finding the maximum element inside every sliding window of size K in O(N) total time?', 'multiple_choice', 'hard', 'A monotonic double-ended queue (deque) storing indices in decreasing value order pops expired front indices and weaker back candidates in O(1) amortized per step.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000313', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000304', 'Which depth-first traversal of a valid Binary Search Tree (BST) outputs node keys in strictly ascending sorted order?', 'multiple_choice', 'easy', 'Inorder traversal visits Left subtree, Root, then Right subtree, producing BST keys in non-decreasing sorted order.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000314', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000304', 'What is the worst-case search time complexity in an unbalanced Binary Search Tree built from N already-sorted keys?', 'multiple_choice', 'medium', 'Inserting sorted keys sequentially degenerates the BST into a skewed chain of height N, causing O(N) search latency.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000315', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000304', 'When deleting a node with two children from a Binary Search Tree, which replacement preserves the BST ordering invariant?', 'multiple_choice', 'medium', 'Replacing the node''s key with either its inorder successor (minimum in right subtree) or inorder predecessor (maximum in left subtree) maintains BST order.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000316', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000304', 'In an AVL tree, which height-balance invariant triggers a single or double tree rotation after an insertion or deletion?', 'multiple_choice', 'hard', 'Every node''s balance factor (height(left) - height(right)) must remain in {-1, 0, +1}; magnitude >= 2 triggers LL, RR, LR, or RL rebalancing rotations.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000317', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000305', 'When a 0-indexed binary heap is stored in an array, what are the indices of the left and right children of node i?', 'multiple_choice', 'easy', 'In 0-indexed array representation of a complete binary tree, node i''s children sit at 2*i + 1 and 2*i + 2.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000318', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000305', 'What is the tight worst-case time complexity of Floyd''s bottom-up buildHeap algorithm on an array of N elements?', 'multiple_choice', 'medium', 'Because half the nodes are leaves (height 0) and exponentially fewer nodes sit near the root, bottom-up heapification sums to O(N) total work.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000319', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000305', 'To find the K largest elements in an unsorted stream of N items (where K << N) using O(K) space, which heap structure is optimal?', 'multiple_choice', 'medium', 'Maintain a min-heap of size K: if a new item exceeds heap.min(), pop the minimum and push the new item in O(N log K) total time.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000320', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000305', 'How can the running median of a streaming integer sequence be computed in O(log N) per insertion and O(1) per median query?', 'multiple_choice', 'hard', 'Pair a max-heap storing the lower half of numbers with a min-heap storing the upper half, rebalancing sizes so they differ by at most 1.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000321', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000306', 'Under simple uniform hashing with bounded load factor alpha = N/M, what is the expected time complexity of lookup in a hash table?', 'multiple_choice', 'easy', 'When the load factor alpha is kept bounded by resizing, expected bucket probe/chain length is O(1 + alpha) = O(1).', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000322', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000306', 'What clustering phenomenon degrades lookup performance in open addressing with linear probing h(k, i) = (h0(k) + i) mod M?', 'multiple_choice', 'medium', 'Primary clustering forms long contiguous blocks of occupied slots, forcing colliding keys to probe across entire merged clusters.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000323', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000306', 'In open-addressed hash tables, why must deleting an element write a tombstone marker instead of immediately clearing the slot to NULL?', 'multiple_choice', 'medium', 'Clearing a slot to NULL prematurely terminates probe chains for subsequent keys that hashed past that slot during insertion.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000324', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000306', 'Why must two objects a and b that satisfy a == b in languages like Python or Java always produce identical hash codes?', 'multiple_choice', 'hard', 'Hash tables locate keys by bucket hash first and then test equality; unequal hash codes for equal keys would cause lookups in the wrong bucket and fail to find existing entries.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1);

-- ------------------------------------------------------------------------------
-- SKILL_04: ALGORITHMS (24 Questions across Topics 401..406)
-- ------------------------------------------------------------------------------

INSERT OR IGNORE INTO questions (id, skill_id, topic_id, question_text, question_type, difficulty, explanation, marks, source_type, verification_status, approved_at, is_active) VALUES
  ('50000000-0000-4000-8000-000000000401', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000401', 'Order the asymptotic growth rates from slowest-growing to fastest-growing as N approaches infinity:', 'multiple_choice', 'easy', 'Logarithmic O(log N) grows slower than linear O(N), which grows slower than linearithmic O(N log N), followed by quadratic O(N^2).', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000402', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000401', 'Using the Master Theorem, what is the tight asymptotic runtime for the recurrence T(N) = 2T(N/2) + Theta(N)?', 'multiple_choice', 'medium', 'Here a=2, b=2, so N^(log_b a) = N^1 matches f(N) = Theta(N) (Case 2), yielding Theta(N log N).', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000403', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000401', 'What is the time complexity of the harmonic loop: for i in range(1, n+1): for j in range(i, n+1, i): pass?', 'multiple_choice', 'medium', 'The inner loop executes n/i times for each i from 1 to n, summing to n * H_n = O(n log n).', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000404', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000401', 'Which statement accurately distinguishes worst-case analysis from amortized analysis?', 'multiple_choice', 'hard', 'Worst-case bounds a single operation in isolation, whereas amortized analysis bounds the average cost per operation over any arbitrary sequence of M operations.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000405', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000402', 'Which sorting algorithm guarantees O(N log N) worst-case time AND preserves relative order of equal keys (stability)?', 'multiple_choice', 'easy', 'Merge Sort splits inputs evenly and merges equal keys in left-before-right order, guaranteeing stability and O(N log N) worst-case runtime.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000406', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000402', 'Why is randomized pivot selection used in Quicksort on production datasets?', 'multiple_choice', 'medium', 'Fixed first/last pivots trigger O(N^2) runtime on already-sorted or reverse-sorted inputs; randomizing pivots yields O(N log N) expected time regardless of input order.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000407', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000402', 'In binary search on a monotonic boolean predicate P(x) (false...false, true...true), why is mid = low + (high - low) // 2 preferred over (low + high) // 2?', 'multiple_choice', 'medium', 'Computing low + (high - low) // 2 avoids signed 32-bit/64-bit integer overflow when low + high exceeds MAX_INT.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000408', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000402', 'Why is Omega(N log N) the proven lower bound for comparison-based sorting algorithms?', 'multiple_choice', 'hard', 'Any binary decision tree distinguishing all N! permutations must have at least N! leaves, requiring height >= log2(N!) = Omega(N log N) comparisons.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000409', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000403', 'What happens at runtime if a recursive function lacks a reachable base case?', 'multiple_choice', 'easy', 'Unbounded recursive calls exhaust the call stack, raising a stack overflow / RecursionError.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000410', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000403', 'In backtracking search (such as N-Queens or Sudoku), what are the three core steps executed at each valid choice?', 'multiple_choice', 'medium', 'Choose (apply state change), Explore (recurse deeper), and Unchoose (undo state change cleanly before trying the next branch).', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000411', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000403', 'How many distinct subsets exist in the power set generated by backtracking over N unique elements?', 'multiple_choice', 'medium', 'Each of the N elements can independently be included or excluded, yielding 2^N distinct subsets.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000412', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000403', 'Why does sorting candidates and skipping nums[i] == nums[i - 1] (when i > start) eliminate duplicate combinations without needing a hash set?', 'multiple_choice', 'hard', 'Sorting groups identical elements adjacently; skipping identical values at the same recursion depth ensures each unique multiset configuration is explored once.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000413', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000404', 'Which two properties must a problem exhibit to be solved effectively with Dynamic Programming?', 'multiple_choice', 'easy', 'Optimal substructure (optimal solution composed from optimal subproblems) and overlapping subproblems (same subproblems recur repeatedly).', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000414', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000404', 'How does top-down memoization compare to bottom-up tabulation in Dynamic Programming?', 'multiple_choice', 'medium', 'Memoization solves recursively on demand and caches states in a table, whereas tabulation iterates in topological state order without recursion stack overhead.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000415', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000404', 'In 0/1 Knapsack with N items and integer capacity W, why must the 1D space-optimized loop iterate capacity w downwards from W down to weight[i]?', 'multiple_choice', 'medium', 'Iterating downwards ensures dp[w - weight[i]] still reflects row i-1 (each item used at most once), whereas upward iteration would allow unbounded reuse.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000416', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000404', 'What is the time complexity of finding the Longest Common Subsequence (LCS) of two strings of lengths M and N using standard 2D DP?', 'multiple_choice', 'hard', 'Filling an (M+1) x (N+1) DP grid with O(1) transitions takes O(M * N) time (with space optimizable to O(min(M, N))).', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000417', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000405', 'Which graph traversal guarantees finding the shortest path (fewest edges) from a source vertex in an unweighted graph?', 'multiple_choice', 'easy', 'Breadth-First Search (BFS) explores vertices layer by layer in non-decreasing edge-distance order from the source.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000418', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000405', 'In Kahn''s BFS algorithm for topological sorting of a directed graph with V vertices, how do you detect that the graph contains a cycle?', 'multiple_choice', 'medium', 'If the number of vertices emitted from the zero-indegree queue is strictly less than V, the remaining vertices belong to or depend on a cycle.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000419', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000405', 'When detecting cycles in a directed graph via DFS, why are three states (unvisited, visiting/on-stack, visited) required instead of two boolean visited states?', 'multiple_choice', 'medium', 'Encountering an already-visited node via a cross or forward edge is valid in a DAG; only reaching an ancestor currently on the active recursion stack proves a cycle.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000420', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000405', 'Why is a graph bipartite if and only if it contains no odd-length cycles?', 'multiple_choice', 'hard', 'Two-coloring a graph alternates colors along each edge; an odd cycle forces adjacent vertices on the closing edge to receive the same color.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000421', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000406', 'In the classic Interval Scheduling Maximization problem, which greedy criterion selects the maximum number of non-overlapping intervals?', 'multiple_choice', 'easy', 'Sorting intervals by earliest finishing time and greedily picking compatible intervals maximizes remaining time for subsequent intervals.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000422', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000406', 'Why can Dijkstra''s shortest-path algorithm fail if a graph contains negative edge weights?', 'multiple_choice', 'medium', 'Dijkstra assumes finalized settled vertices never gain a shorter path later, which breaks when a negative edge reduces the distance to an already settled node.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000423', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000406', 'How does Kruskal''s Minimum Spanning Tree algorithm use a Disjoint Set Union (Union-Find) structure?', 'multiple_choice', 'medium', 'After sorting edges by ascending weight, Kruskal uses Union-Find to check in nearly O(1) amortized time whether an edge''s endpoints lie in different components without forming a cycle.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000424', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000406', 'Why does greedy selection work for Fractional Knapsack and coin systems like US denominations, yet fail for general 0/1 Knapsack or arbitrary coin denominations?', 'multiple_choice', 'hard', 'Fractional Knapsack permits splitting items so highest value-per-weight always satisfies the greedy-choice property, whereas discrete 0/1 constraints can trap greedy ratios into suboptimal leftover capacity.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1);

-- Options for SKILL_03 & SKILL_04 (48 questions x 4 = 192 options)
INSERT OR IGNORE INTO question_options (id, question_id, option_label, option_text, is_correct, display_order) VALUES
  ('51000000-0000-4000-8000-000000003011', '50000000-0000-4000-8000-000000000301', 'A', 'Because arrays automatically maintain a balanced binary tree internally', 0, 1),
  ('51000000-0000-4000-8000-000000003012', '50000000-0000-4000-8000-000000000301', 'B', 'Because the memory address is computed directly in constant time via base + i * stride', 1, 2),
  ('51000000-0000-4000-8000-000000003013', '50000000-0000-4000-8000-000000000301', 'C', 'Because arrays skip bounds checking in CPU hardware', 0, 3),
  ('51000000-0000-4000-8000-000000003014', '50000000-0000-4000-8000-000000000301', 'D', 'Because CPU caches always store the entire array in L1', 0, 4),

  ('51000000-0000-4000-8000-000000003021', '50000000-0000-4000-8000-000000000302', 'A', 'To keep append O(1) amortized instead of O(N^2) total copy cost across N insertions', 1, 1),
  ('51000000-0000-4000-8000-000000003022', '50000000-0000-4000-8000-000000000302', 'B', 'Because operating systems only allocate power-of-two pages', 0, 2),
  ('51000000-0000-4000-8000-000000003023', '50000000-0000-4000-8000-000000000302', 'C', 'To prevent integer index overflow', 0, 3),
  ('51000000-0000-4000-8000-000000003024', '50000000-0000-4000-8000-000000000302', 'D', 'Because arrays cannot store odd lengths in RAM', 0, 4),

  ('51000000-0000-4000-8000-000000003031', '50000000-0000-4000-8000-000000000303', 'A', 'Selection sort followed by adjacent comparison', 0, 1),
  ('51000000-0000-4000-8000-000000003032', '50000000-0000-4000-8000-000000000303', 'B', 'Binary search over suffix arrays without preprocessing', 0, 2),
  ('51000000-0000-4000-8000-000000003033', '50000000-0000-4000-8000-000000000303', 'C', 'Sliding window paired with a character-index hash map', 1, 3),
  ('51000000-0000-4000-8000-000000003034', '50000000-0000-4000-8000-000000000303', 'D', 'Recursive backtracking over all 2^N subsequences', 0, 4),

  ('51000000-0000-4000-8000-000000003041', '50000000-0000-4000-8000-000000000304', 'A', 'It hashes every substring of length M into a Bloom filter', 0, 1),
  ('51000000-0000-4000-8000-000000003042', '50000000-0000-4000-8000-000000000304', 'B', 'It shifts the text cursor backwards to re-verify earlier characters', 0, 2),
  ('51000000-0000-4000-8000-000000003043', '50000000-0000-4000-8000-000000000304', 'C', 'It sorts the pattern characters lexicographically', 0, 3),
  ('51000000-0000-4000-8000-000000003044', '50000000-0000-4000-8000-000000000304', 'D', 'It falls back to the longest matching proper prefix-suffix without backtracking the text pointer', 1, 4),

  ('51000000-0000-4000-8000-000000003051', '50000000-0000-4000-8000-000000000305', 'A', 'O(1)', 1, 1),
  ('51000000-0000-4000-8000-000000003052', '50000000-0000-4000-8000-000000000305', 'B', 'O(log N)', 0, 2),
  ('51000000-0000-4000-8000-000000003053', '50000000-0000-4000-8000-000000000305', 'C', 'O(N)', 0, 3),
  ('51000000-0000-4000-8000-000000003054', '50000000-0000-4000-8000-000000000305', 'D', 'O(N log N)', 0, 4),

  ('51000000-0000-4000-8000-000000003061', '50000000-0000-4000-8000-000000000306', 'A', 'Doubly linked lists store elements contiguously in RAM', 0, 1),
  ('51000000-0000-4000-8000-000000003062', '50000000-0000-4000-8000-000000000306', 'B', 'Each node holds a prev pointer allowing direct O(1) neighbor relinking without traversing from head', 1, 2),
  ('51000000-0000-4000-8000-000000003063', '50000000-0000-4000-8000-000000000306', 'C', 'Doubly linked lists maintain an auxiliary index array', 0, 3),
  ('51000000-0000-4000-8000-000000003064', '50000000-0000-4000-8000-000000000306', 'D', 'Singly linked lists cannot delete nodes at all', 0, 4),

  ('51000000-0000-4000-8000-000000003071', '50000000-0000-4000-8000-000000000307', 'A', 'Store every visited node pointer in a hash set', 0, 1),
  ('51000000-0000-4000-8000-000000003072', '50000000-0000-4000-8000-000000000307', 'B', 'Reverse the list in-place twice and compare heads', 0, 2),
  ('51000000-0000-4000-8000-000000003073', '50000000-0000-4000-8000-000000000307', 'C', 'Advance a slow pointer by 1 step and a fast pointer by 2 steps until they collide or reach null', 1, 3),
  ('51000000-0000-4000-8000-000000003074', '50000000-0000-4000-8000-000000000307', 'D', 'Compare adjacent node values for duplicates', 0, 4),

  ('51000000-0000-4000-8000-000000003081', '50000000-0000-4000-8000-000000000308', 'A', 'A Binary Search Tree plus a Queue', 0, 1),
  ('51000000-0000-4000-8000-000000003082', '50000000-0000-4000-8000-000000000308', 'B', 'A dynamic array plus a Stack', 0, 2),
  ('51000000-0000-4000-8000-000000003083', '50000000-0000-4000-8000-000000000308', 'C', 'Two min-heaps balanced by size', 0, 3),
  ('51000000-0000-4000-8000-000000003084', '50000000-0000-4000-8000-000000000308', 'D', 'A Hash Map keyed to nodes combined with a Doubly Linked List for recency ordering', 1, 4),

  ('51000000-0000-4000-8000-000000003091', '50000000-0000-4000-8000-000000000309', 'A', 'Stack is LIFO and Queue is FIFO', 1, 1),
  ('51000000-0000-4000-8000-000000003092', '50000000-0000-4000-8000-000000000309', 'B', 'Stack is FIFO and Queue is LIFO', 0, 2),
  ('51000000-0000-4000-8000-000000003093', '50000000-0000-4000-8000-000000000309', 'C', 'Both are strictly random-access by key', 0, 3),
  ('51000000-0000-4000-8000-000000003094', '50000000-0000-4000-8000-000000000309', 'D', 'Both always remove the minimum numeric value first', 0, 4),

  ('51000000-0000-4000-8000-000000003101', '50000000-0000-4000-8000-000000000310', 'A', 'O(N) amortized enqueue and O(N) amortized dequeue', 0, 1),
  ('51000000-0000-4000-8000-000000003102', '50000000-0000-4000-8000-000000000310', 'B', 'O(1) amortized for both enqueue and dequeue because each item transfers between stacks at most once', 1, 2),
  ('51000000-0000-4000-8000-000000003103', '50000000-0000-4000-8000-000000000310', 'C', 'O(log N) per operation', 0, 3),
  ('51000000-0000-4000-8000-000000003104', '50000000-0000-4000-8000-000000000310', 'D', 'O(N^2) because elements move on every call', 0, 4),

  ('51000000-0000-4000-8000-000000003111', '50000000-0000-4000-8000-000000000311', 'A', 'Because monotonic stacks sort the input array in-place', 0, 1),
  ('51000000-0000-4000-8000-000000003112', '50000000-0000-4000-8000-000000000311', 'B', 'Because stacks automatically cache duplicate lookups', 0, 2),
  ('51000000-0000-4000-8000-000000003113', '50000000-0000-4000-8000-000000000311', 'C', 'Because each element is pushed and popped at most once while popping resolves smaller unresolved items', 1, 3),
  ('51000000-0000-4000-8000-000000003114', '50000000-0000-4000-8000-000000000311', 'D', 'Because binary search is performed inside the stack array', 0, 4),

  ('51000000-0000-4000-8000-000000003121', '50000000-0000-4000-8000-000000000312', 'A', 'A singly linked list sorted on every slide', 0, 1),
  ('51000000-0000-4000-8000-000000003122', '50000000-0000-4000-8000-000000000312', 'B', 'A hash table of frequencies without removal', 0, 2),
  ('51000000-0000-4000-8000-000000003123', '50000000-0000-4000-8000-000000000312', 'C', 'A stack holding only the window''s last element', 0, 3),
  ('51000000-0000-4000-8000-000000003124', '50000000-0000-4000-8000-000000000312', 'D', 'A monotonic deque storing candidate indices in decreasing value order', 1, 4),

  ('51000000-0000-4000-8000-000000003131', '50000000-0000-4000-8000-000000000313', 'A', 'Inorder traversal (Left, Root, Right)', 1, 1),
  ('51000000-0000-4000-8000-000000003132', '50000000-0000-4000-8000-000000000313', 'B', 'Preorder traversal (Root, Left, Right)', 0, 2),
  ('51000000-0000-4000-8000-000000003133', '50000000-0000-4000-8000-000000000313', 'C', 'Postorder traversal (Left, Right, Root)', 0, 3),
  ('51000000-0000-4000-8000-000000003134', '50000000-0000-4000-8000-000000000313', 'D', 'Level-order BFS traversal', 0, 4),

  ('51000000-0000-4000-8000-000000003141', '50000000-0000-4000-8000-000000000314', 'A', 'O(log N)', 0, 1),
  ('51000000-0000-4000-8000-000000003142', '50000000-0000-4000-8000-000000000314', 'B', 'O(N) because the BST degenerates into a skewed linear chain', 1, 2),
  ('51000000-0000-4000-8000-000000003143', '50000000-0000-4000-8000-000000000314', 'C', 'O(1)', 0, 3),
  ('51000000-0000-4000-8000-000000003144', '50000000-0000-4000-8000-000000000314', 'D', 'O(N log N)', 0, 4),

  ('51000000-0000-4000-8000-000000003151', '50000000-0000-4000-8000-000000000315', 'A', 'Promote the root''s grandparent directly', 0, 1),
  ('51000000-0000-4000-8000-000000003152', '50000000-0000-4000-8000-000000000315', 'B', 'Delete the entire left subtree alongside it', 0, 2),
  ('51000000-0000-4000-8000-000000003153', '50000000-0000-4000-8000-000000000315', 'C', 'Replace with the inorder successor (min of right subtree) or inorder predecessor (max of left subtree)', 1, 3),
  ('51000000-0000-4000-8000-000000003154', '50000000-0000-4000-8000-000000000315', 'D', 'Swap with any leaf node regardless of value', 0, 4),

  ('51000000-0000-4000-8000-000000003161', '50000000-0000-4000-8000-000000000316', 'A', 'Total node count difference exceeding 10', 0, 1),
  ('51000000-0000-4000-8000-000000003162', '50000000-0000-4000-8000-000000000316', 'B', 'Two consecutive red edges along a root-to-leaf path', 0, 2),
  ('51000000-0000-4000-8000-000000003163', '50000000-0000-4000-8000-000000000316', 'C', 'Key difference between siblings exceeding half the root key', 0, 3),
  ('51000000-0000-4000-8000-000000003164', '50000000-0000-4000-8000-000000000316', 'D', 'Subtree height difference |height(left) - height(right)| reaching 2 or greater', 1, 4),

  ('51000000-0000-4000-8000-000000003171', '50000000-0000-4000-8000-000000000317', 'A', '2*i + 1 and 2*i + 2', 1, 1),
  ('51000000-0000-4000-8000-000000003172', '50000000-0000-4000-8000-000000000317', 'B', 'i/2 and i/2 + 1', 0, 2),
  ('51000000-0000-4000-8000-000000003173', '50000000-0000-4000-8000-000000000317', 'C', 'i + 1 and i + 2', 0, 3),
  ('51000000-0000-4000-8000-000000003174', '50000000-0000-4000-8000-000000000317', 'D', '2*i and 2*i + 1', 0, 4),

  ('51000000-0000-4000-8000-000000003181', '50000000-0000-4000-8000-000000000318', 'A', 'O(N log N)', 0, 1),
  ('51000000-0000-4000-8000-000000003182', '50000000-0000-4000-8000-000000000318', 'B', 'O(N)', 1, 2),
  ('51000000-0000-4000-8000-000000003183', '50000000-0000-4000-8000-000000000318', 'C', 'O(N^2)', 0, 3),
  ('51000000-0000-4000-8000-000000003184', '50000000-0000-4000-8000-000000000318', 'D', 'O(log N)', 0, 4),

  ('51000000-0000-4000-8000-000000003191', '50000000-0000-4000-8000-000000000319', 'A', 'A max-heap of capacity N', 0, 1),
  ('51000000-0000-4000-8000-000000003192', '50000000-0000-4000-8000-000000000319', 'B', 'A sorted linked list of size N', 0, 2),
  ('51000000-0000-4000-8000-000000003193', '50000000-0000-4000-8000-000000000319', 'C', 'A min-heap bounded to size K keeping the K largest elements seen so far', 1, 3),
  ('51000000-0000-4000-8000-000000003194', '50000000-0000-4000-8000-000000000319', 'D', 'A hash table of size K', 0, 4),

  ('51000000-0000-4000-8000-000000003201', '50000000-0000-4000-8000-000000000320', 'A', 'Re-sort an array on every insert', 0, 1),
  ('51000000-0000-4000-8000-000000003202', '50000000-0000-4000-8000-000000000320', 'B', 'Store values in an unsorted hash map', 0, 2),
  ('51000000-0000-4000-8000-000000003203', '50000000-0000-4000-8000-000000000320', 'C', 'Use a single circular FIFO queue', 0, 3),
  ('51000000-0000-4000-8000-000000003204', '50000000-0000-4000-8000-000000000320', 'D', 'Maintain a max-heap for the lower half and a min-heap for the upper half balanced within size +-1', 1, 4),

  ('51000000-0000-4000-8000-000000003211', '50000000-0000-4000-8000-000000000321', 'A', 'O(1)', 1, 1),
  ('51000000-0000-4000-8000-000000003212', '50000000-0000-4000-8000-000000000321', 'B', 'O(log N)', 0, 2),
  ('51000000-0000-4000-8000-000000003213', '50000000-0000-4000-8000-000000000321', 'C', 'O(N)', 0, 3),
  ('51000000-0000-4000-8000-000000003214', '50000000-0000-4000-8000-000000000321', 'D', 'O(N log N)', 0, 4),

  ('51000000-0000-4000-8000-000000003221', '50000000-0000-4000-8000-000000000322', 'A', 'Bucket chaining overflow', 0, 1),
  ('51000000-0000-4000-8000-000000003222', '50000000-0000-4000-8000-000000000322', 'B', 'Primary clustering of contiguous occupied slots', 1, 2),
  ('51000000-0000-4000-8000-000000003223', '50000000-0000-4000-8000-000000000322', 'C', 'Perfect hashing collision', 0, 3),
  ('51000000-0000-4000-8000-000000003224', '50000000-0000-4000-8000-000000000322', 'D', 'Cuckoo cycle thrashing', 0, 4),

  ('51000000-0000-4000-8000-000000003231', '50000000-0000-4000-8000-000000000323', 'A', 'Because NULL slots cannot be overwritten by future inserts', 0, 1),
  ('51000000-0000-4000-8000-000000003232', '50000000-0000-4000-8000-000000000323', 'B', 'Because tombstones compress keys automatically', 0, 2),
  ('51000000-0000-4000-8000-000000003233', '50000000-0000-4000-8000-000000000323', 'C', 'Because resetting a slot to NULL would prematurely break probe sequences for keys stored farther along the chain', 1, 3),
  ('51000000-0000-4000-8000-000000003234', '50000000-0000-4000-8000-000000000323', 'D', 'Because hash functions require integer slots to remain non-empty forever', 0, 4),

  ('51000000-0000-4000-8000-000000003241', '50000000-0000-4000-8000-000000000324', 'A', 'Otherwise hash tables cannot compute load factor', 0, 1),
  ('51000000-0000-4000-8000-000000003242', '50000000-0000-4000-8000-000000000324', 'B', 'Because two different keys are forbidden from ever sharing a hash', 0, 2),
  ('51000000-0000-4000-8000-000000003243', '50000000-0000-4000-8000-000000000324', 'C', 'Because equality comparisons automatically invoke hash()', 0, 3),
  ('51000000-0000-4000-8000-000000003244', '50000000-0000-4000-8000-000000000324', 'D', 'Because lookups inspect the bucket selected by hash first; differing hashes send equal keys to different buckets', 1, 4),

  ('51000000-0000-4000-8000-000000004011', '50000000-0000-4000-8000-000000000401', 'A', 'O(log N) < O(N) < O(N log N) < O(N^2)', 1, 1),
  ('51000000-0000-4000-8000-000000004012', '50000000-0000-4000-8000-000000000401', 'B', 'O(N) < O(log N) < O(N log N) < O(N^2)', 0, 2),
  ('51000000-0000-4000-8000-000000004013', '50000000-0000-4000-8000-000000000401', 'C', 'O(log N) < O(N log N) < O(N) < O(N^2)', 0, 3),
  ('51000000-0000-4000-8000-000000004014', '50000000-0000-4000-8000-000000000401', 'D', 'O(N^2) < O(N log N) < O(N) < O(log N)', 0, 4),

  ('51000000-0000-4000-8000-000000004021', '50000000-0000-4000-8000-000000000402', 'A', 'Theta(N)', 0, 1),
  ('51000000-0000-4000-8000-000000004022', '50000000-0000-4000-8000-000000000402', 'B', 'Theta(N log N)', 1, 2),
  ('51000000-0000-4000-8000-000000004023', '50000000-0000-4000-8000-000000000402', 'C', 'Theta(N^2)', 0, 3),
  ('51000000-0000-4000-8000-000000004024', '50000000-0000-4000-8000-000000000402', 'D', 'Theta(log N)', 0, 4),

  ('51000000-0000-4000-8000-000000004031', '50000000-0000-4000-8000-000000000403', 'A', 'O(N)', 0, 1),
  ('51000000-0000-4000-8000-000000004032', '50000000-0000-4000-8000-000000000403', 'B', 'O(N^2)', 0, 2),
  ('51000000-0000-4000-8000-000000004033', '50000000-0000-4000-8000-000000000403', 'C', 'O(N log N)', 1, 3),
  ('51000000-0000-4000-8000-000000004034', '50000000-0000-4000-8000-000000000403', 'D', 'O(sqrt(N))', 0, 4),

  ('51000000-0000-4000-8000-000000004041', '50000000-0000-4000-8000-000000000404', 'A', 'Amortized analysis assumes uniformly random input distributions', 0, 1),
  ('51000000-0000-4000-8000-000000004042', '50000000-0000-4000-8000-000000000404', 'B', 'Worst-case analysis ignores space complexity', 0, 2),
  ('51000000-0000-4000-8000-000000004043', '50000000-0000-4000-8000-000000000404', 'C', 'Amortized complexity always equals average-case complexity', 0, 3),
  ('51000000-0000-4000-8000-000000004044', '50000000-0000-4000-8000-000000000404', 'D', 'Worst-case bounds a single call, whereas amortized bounds the guaranteed per-operation average over any sequence of calls', 1, 4),

  ('51000000-0000-4000-8000-000000004051', '50000000-0000-4000-8000-000000000405', 'A', 'Merge Sort', 1, 1),
  ('51000000-0000-4000-8000-000000004052', '50000000-0000-4000-8000-000000000405', 'B', 'Heapsort', 0, 2),
  ('51000000-0000-4000-8000-000000004053', '50000000-0000-4000-8000-000000000405', 'C', 'Quicksort (Lomuto)', 0, 3),
  ('51000000-0000-4000-8000-000000004054', '50000000-0000-4000-8000-000000000405', 'D', 'Selection Sort', 0, 4),

  ('51000000-0000-4000-8000-000000004061', '50000000-0000-4000-8000-000000000406', 'A', 'It eliminates the partitioning phase entirely', 0, 1),
  ('51000000-0000-4000-8000-000000004062', '50000000-0000-4000-8000-000000000406', 'B', 'It avoids deterministic O(N^2) worst-case splits on sorted or adversarial inputs', 1, 2),
  ('51000000-0000-4000-8000-000000004063', '50000000-0000-4000-8000-000000000406', 'C', 'It makes Quicksort stable', 0, 3),
  ('51000000-0000-4000-8000-000000004064', '50000000-0000-4000-8000-000000000406', 'D', 'It reduces auxiliary recursion stack to O(1) strictly', 0, 4),

  ('51000000-0000-4000-8000-000000004071', '50000000-0000-4000-8000-000000000407', 'A', 'It runs one fewer CPU instruction', 0, 1),
  ('51000000-0000-4000-8000-000000004072', '50000000-0000-4000-8000-000000000407', 'B', 'It handles negative array indices in C', 0, 2),
  ('51000000-0000-4000-8000-000000004073', '50000000-0000-4000-8000-000000000407', 'C', 'It prevents signed integer overflow when low + high exceeds integer bounds', 1, 3),
  ('51000000-0000-4000-8000-000000004074', '50000000-0000-4000-8000-000000000407', 'D', 'It rounds up instead of down', 0, 4),

  ('51000000-0000-4000-8000-000000004081', '50000000-0000-4000-8000-000000000408', 'A', 'Because arrays cannot be swapped faster than O(N log N)', 0, 1),
  ('51000000-0000-4000-8000-000000004082', '50000000-0000-4000-8000-000000000408', 'B', 'Because RAM access takes O(log N) per read', 0, 2),
  ('51000000-0000-4000-8000-000000004083', '50000000-0000-4000-8000-000000000408', 'C', 'Because every valid comparison-sort only operates on linked lists', 0, 3),
  ('51000000-0000-4000-8000-000000004084', '50000000-0000-4000-8000-000000000408', 'D', 'Because a binary comparison tree distinguishing N! permutations requires height >= log2(N!) = Omega(N log N)', 1, 4),

  ('51000000-0000-4000-8000-000000004091', '50000000-0000-4000-8000-000000000409', 'A', 'Infinite recursion causing call-stack overflow / RecursionError', 1, 1),
  ('51000000-0000-4000-8000-000000004092', '50000000-0000-4000-8000-000000000409', 'B', 'The function returns None after one call', 0, 2),
  ('51000000-0000-4000-8000-000000004093', '50000000-0000-4000-8000-000000000409', 'C', 'The compiler converts it into a finite loop', 0, 3),
  ('51000000-0000-4000-8000-000000004094', '50000000-0000-4000-8000-000000000409', 'D', 'It prints an empty list silently', 0, 4),

  ('51000000-0000-4000-8000-000000004101', '50000000-0000-4000-8000-000000000410', 'A', 'Sort, Hash, Return', 0, 1),
  ('51000000-0000-4000-8000-000000004102', '50000000-0000-4000-8000-000000000410', 'B', 'Choose (apply state), Explore (recurse), and Unchoose (undo state before next sibling branch)', 1, 2),
  ('51000000-0000-4000-8000-000000004103', '50000000-0000-4000-8000-000000000410', 'C', 'Allocate, Lock, Garbage Collect', 0, 3),
  ('51000000-0000-4000-8000-000000004104', '50000000-0000-4000-8000-000000000410', 'D', 'Split, Merge, Relax', 0, 4),

  ('51000000-0000-4000-8000-000000004111', '50000000-0000-4000-8000-000000000411', 'A', 'N^2', 0, 1),
  ('51000000-0000-4000-8000-000000004112', '50000000-0000-4000-8000-000000000411', 'B', 'N!', 0, 2),
  ('51000000-0000-4000-8000-000000004113', '50000000-0000-4000-8000-000000000411', 'C', '2^N', 1, 3),
  ('51000000-0000-4000-8000-000000004114', '50000000-0000-4000-8000-000000000411', 'D', 'N log N', 0, 4),

  ('51000000-0000-4000-8000-000000004121', '50000000-0000-4000-8000-000000000412', 'A', 'Because sorting turns combinations into binary search trees', 0, 1),
  ('51000000-0000-4000-8000-000000004122', '50000000-0000-4000-8000-000000000412', 'B', 'Because equal adjacent numbers cannot form valid sums', 0, 2),
  ('51000000-0000-4000-8000-000000004123', '50000000-0000-4000-8000-000000000412', 'C', 'Because backtracking stops immediately on the first duplicate', 0, 3),
  ('51000000-0000-4000-8000-000000004124', '50000000-0000-4000-8000-000000000412', 'D', 'Because sorting groups duplicates adjacently, so skipping equal candidates at the same recursion level avoids identical branches', 1, 4),

  ('51000000-0000-4000-8000-000000004131', '50000000-0000-4000-8000-000000000413', 'A', 'Optimal substructure and overlapping subproblems', 1, 1),
  ('51000000-0000-4000-8000-000000004132', '50000000-0000-4000-8000-000000000413', 'B', 'Disjoint subproblems and greedy-choice uniqueness', 0, 2),
  ('51000000-0000-4000-8000-000000004133', '50000000-0000-4000-8000-000000000413', 'C', 'Randomness and sorted input arrays', 0, 3),
  ('51000000-0000-4000-8000-000000004134', '50000000-0000-4000-8000-000000000413', 'D', 'Constant space and zero branching', 0, 4),

  ('51000000-0000-4000-8000-000000004141', '50000000-0000-4000-8000-000000000414', 'A', 'Tabulation cannot solve 2D problems', 0, 1),
  ('51000000-0000-4000-8000-000000004142', '50000000-0000-4000-8000-000000000414', 'B', 'Memoization uses recursion + cache on demand; tabulation fills states iteratively bottom-up without call-stack risk', 1, 2),
  ('51000000-0000-4000-8000-000000004143', '50000000-0000-4000-8000-000000000414', 'C', 'Memoization runs in O(1) space while tabulation runs in exponential time', 0, 3),
  ('51000000-0000-4000-8000-000000004144', '50000000-0000-4000-8000-000000000414', 'D', 'Tabulation skips base cases automatically', 0, 4),

  ('51000000-0000-4000-8000-000000004151', '50000000-0000-4000-8000-000000000415', 'A', 'To sort item weights dynamically', 0, 1),
  ('51000000-0000-4000-8000-000000004152', '50000000-0000-4000-8000-000000000415', 'B', 'To prevent integer underflow when w is 0', 0, 2),
  ('51000000-0000-4000-8000-000000004153', '50000000-0000-4000-8000-000000000415', 'C', 'To ensure each item is considered at most once by reading unmodified values from the previous item layer', 1, 3),
  ('51000000-0000-4000-8000-000000004154', '50000000-0000-4000-8000-000000000415', 'D', 'Because 1D arrays iterate backwards faster in hardware', 0, 4),

  ('51000000-0000-4000-8000-000000004161', '50000000-0000-4000-8000-000000000416', 'A', 'O(M + N)', 0, 1),
  ('51000000-0000-4000-8000-000000004162', '50000000-0000-4000-8000-000000000416', 'B', 'O(2^(M+N))', 0, 2),
  ('51000000-0000-4000-8000-000000004163', '50000000-0000-4000-8000-000000000416', 'C', 'O(M log N)', 0, 3),
  ('51000000-0000-4000-8000-000000004164', '50000000-0000-4000-8000-000000000416', 'D', 'O(M * N)', 1, 4),

  ('51000000-0000-4000-8000-000000004171', '50000000-0000-4000-8000-000000000417', 'A', 'Breadth-First Search (BFS)', 1, 1),
  ('51000000-0000-4000-8000-000000004172', '50000000-0000-4000-8000-000000000417', 'B', 'Depth-First Search (DFS)', 0, 2),
  ('51000000-0000-4000-8000-000000004173', '50000000-0000-4000-8000-000000000417', 'C', 'Kruskal''s algorithm', 0, 3),
  ('51000000-0000-4000-8000-000000004174', '50000000-0000-4000-8000-000000000417', 'D', 'Prim''s algorithm', 0, 4),

  ('51000000-0000-4000-8000-000000004181', '50000000-0000-4000-8000-000000000418', 'A', 'The queue initially contains more than one vertex', 0, 1),
  ('51000000-0000-4000-8000-000000004182', '50000000-0000-4000-8000-000000000418', 'B', 'Fewer than V vertices are processed before the zero-indegree queue empties', 1, 2),
  ('51000000-0000-4000-8000-000000004183', '50000000-0000-4000-8000-000000000418', 'C', 'Any vertex has an outdegree > 1', 0, 3),
  ('51000000-0000-4000-8000-000000004184', '50000000-0000-4000-8000-000000000418', 'D', 'The graph is disconnected', 0, 4),

  ('51000000-0000-4000-8000-000000004191', '50000000-0000-4000-8000-000000000419', 'A', 'Because DFS visits each node up to three times', 0, 1),
  ('51000000-0000-4000-8000-000000004192', '50000000-0000-4000-8000-000000000419', 'B', 'Because directed edges cannot be stored in adjacency lists', 0, 2),
  ('51000000-0000-4000-8000-000000004193', '50000000-0000-4000-8000-000000000419', 'C', 'To distinguish an already-completed node (cross/forward edge in a DAG) from an active ancestor on the current DFS stack (true back-edge cycle)', 1, 3),
  ('51000000-0000-4000-8000-000000004194', '50000000-0000-4000-8000-000000000419', 'D', 'To prevent integer overflow on vertex IDs', 0, 4),

  ('51000000-0000-4000-8000-000000004201', '50000000-0000-4000-8000-000000000420', 'A', 'Because every bipartite graph must be a tree', 0, 1),
  ('51000000-0000-4000-8000-000000004202', '50000000-0000-4000-8000-000000000420', 'B', 'Because even cycles cannot be 2-colored', 0, 2),
  ('51000000-0000-4000-8000-000000004203', '50000000-0000-4000-8000-000000000420', 'C', 'Because directed graphs never contain cycles', 0, 3),
  ('51000000-0000-4000-8000-000000004204', '50000000-0000-4000-8000-000000000420', 'D', 'Because alternating 2 colors along a cycle succeeds iff its length is even; any odd cycle creates a same-color edge conflict', 1, 4),

  ('51000000-0000-4000-8000-000000004211', '50000000-0000-4000-8000-000000000421', 'A', 'Earliest finishing time first', 1, 1),
  ('51000000-0000-4000-8000-000000004212', '50000000-0000-4000-8000-000000000421', 'B', 'Shortest interval duration first', 0, 2),
  ('51000000-0000-4000-8000-000000004213', '50000000-0000-4000-8000-000000000421', 'C', 'Latest starting time first', 0, 3),
  ('51000000-0000-4000-8000-000000004214', '50000000-0000-4000-8000-000000000421', 'D', 'Fewest overlapping neighbors first', 0, 4),

  ('51000000-0000-4000-8000-000000004221', '50000000-0000-4000-8000-000000000422', 'A', 'Because min-heaps cannot store negative numbers', 0, 1),
  ('51000000-0000-4000-8000-000000004222', '50000000-0000-4000-8000-000000000422', 'B', 'Because Dijkstra locks finalized vertices assuming path distances are non-decreasing along edges', 1, 2),
  ('51000000-0000-4000-8000-000000004223', '50000000-0000-4000-8000-000000000422', 'C', 'Because Dijkstra requires an unweighted adjacency matrix', 0, 3),
  ('51000000-0000-4000-8000-000000004224', '50000000-0000-4000-8000-000000000422', 'D', 'Because negative weights turn directed edges into undirected edges', 0, 4),

  ('51000000-0000-4000-8000-000000004231', '50000000-0000-4000-8000-000000000423', 'A', 'To find shortest paths between all vertex pairs', 0, 1),
  ('51000000-0000-4000-8000-000000004232', '50000000-0000-4000-8000-000000000423', 'B', 'To topologically sort undirected trees', 0, 2),
  ('51000000-0000-4000-8000-000000004233', '50000000-0000-4000-8000-000000000423', 'C', 'To test in nearly O(1) amortized time whether adding an edge connects two separate components without forming a cycle', 1, 3),
  ('51000000-0000-4000-8000-000000004234', '50000000-0000-4000-8000-000000000423', 'D', 'To balance binary search trees automatically', 0, 4),

  ('51000000-0000-4000-8000-000000004241', '50000000-0000-4000-8000-000000000424', 'A', 'Because 0/1 Knapsack inputs are always unsorted', 0, 1),
  ('51000000-0000-4000-8000-000000004242', '50000000-0000-4000-8000-000000000424', 'B', 'Because Fractional Knapsack runs on graphs while 0/1 runs on trees', 0, 2),
  ('51000000-0000-4000-8000-000000004243', '50000000-0000-4000-8000-000000000424', 'C', 'Because 0/1 Knapsack lacks optimal substructure', 0, 3),
  ('51000000-0000-4000-8000-000000004244', '50000000-0000-4000-8000-000000000424', 'D', 'Because splitting allows filling 100% of remaining capacity by best ratio, while discrete choices can leave unfillable slack making another combination better', 1, 4);

-- ------------------------------------------------------------------------------
-- SKILL_05: SQL (24 Questions across Topics 501..506)
-- ------------------------------------------------------------------------------

INSERT OR IGNORE INTO questions (id, skill_id, topic_id, question_text, question_type, difficulty, explanation, marks, source_type, verification_status, approved_at, is_active) VALUES
  ('50000000-0000-4000-8000-000000000501', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000501', 'Which ACID property guarantees that a database transaction either commits all of its modifications cleanly or rolls back completely without partial writes?', 'multiple_choice', 'easy', 'Atomicity treats a multi-statement transaction as an indivisible unit of work: all operations succeed or none persist.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000502', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000501', 'How does DELETE FROM orders differ from TRUNCATE TABLE orders in standard relational databases?', 'multiple_choice', 'medium', 'DELETE is a logged row-by-row DML operation supporting WHERE filtering and triggers, whereas TRUNCATE is a DDL-like bulk deallocation operation removing all rows rapidly.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000503', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000501', 'What does ON DELETE RESTRICT enforce when placed on a foreign key column referencing a parent table?', 'multiple_choice', 'medium', 'It rejects attempts to delete a parent row as long as one or more matching child rows still reference it.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000504', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000501', 'Which SQL isolation anomaly occurs when a transaction re-executes the same range query and observes newly inserted rows committed by another concurrent transaction?', 'multiple_choice', 'hard', 'A Phantom Read occurs when new rows matching a transaction''s WHERE predicate appear between two identical range scans inside the same transaction.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000505', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000502', 'When running SELECT * FROM students s LEFT JOIN attempts a ON s.id = a.student_id, what happens for a student who has zero rows in attempts?', 'multiple_choice', 'easy', 'LEFT JOIN retains every row from the left table (students) and fills all columns from the right table (attempts) with NULL when no match exists.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000506', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000502', 'Why does adding WHERE a.status = ''submitted'' after a LEFT JOIN on attempts turn the query effectively into an INNER JOIN?', 'multiple_choice', 'medium', 'Rows without an attempt have a.status = NULL; the WHERE filter evaluates NULL = ''submitted'' to UNKNOWN and discards unmatched left-side rows unless moved into the ON clause.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000507', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000502', 'How many rows does a CROSS JOIN produce between Table A (M rows) and Table B (N rows)?', 'multiple_choice', 'medium', 'A CROSS JOIN computes the full Cartesian product, yielding M * N output rows.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000508', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000502', 'Which relational join pattern finds all employees together with their direct manager''s name when both reside in the same employees(id, name, manager_id) table?', 'multiple_choice', 'hard', 'A Self-Join aliases the employees table twice (e and m) and joins ON e.manager_id = m.id (typically LEFT JOIN so top executives without managers remain visible).', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000509', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000503', 'Which SQL keyword defines a named temporary result set scoped to a single SELECT, INSERT, UPDATE, or DELETE statement?', 'multiple_choice', 'easy', 'The WITH clause introduces one or more Common Table Expressions (CTEs) scoped to that single statement.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000510', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000503', 'Why can NOT IN (SELECT dept_id FROM archived_depts) unexpectedly return zero rows if the subquery emits even a single NULL?', 'multiple_choice', 'medium', 'Under SQL three-valued logic, x <> NULL evaluates to UNKNOWN; if any element in the subquery list is NULL, x NOT IN (...) can never evaluate to TRUE.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000511', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000503', 'How does a correlated subquery differ in execution from a non-correlated scalar subquery?', 'multiple_choice', 'medium', 'A correlated subquery references columns from the outer query row and conceptually evaluates per outer candidate row, whereas an uncorrelated subquery can run once independently.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000512', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000503', 'What are the two mandatory members joined by UNION or UNION ALL inside a WITH RECURSIVE hierarchical CTE?', 'multiple_choice', 'hard', 'An anchor (base) member generating the root rows and a recursive member referencing the CTE name itself until the recursive step yields zero new rows.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000513', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000504', 'Which SQL clause filters grouped buckets AFTER GROUP BY aggregation rather than filtering individual rows before grouping?', 'multiple_choice', 'easy', 'HAVING filters aggregated groups (e.g. HAVING COUNT(*) >= 5), whereas WHERE filters rows prior to grouping.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000514', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000504', 'In a table with 10 rows where 3 rows have score IS NULL, what do COUNT(*) and COUNT(score) return respectively?', 'multiple_choice', 'medium', 'COUNT(*) counts all 10 rows including NULLs, whereas COUNT(column) ignores NULL values and returns 7.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000515', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000504', 'What is the logical SQL query evaluation order among SELECT, FROM, WHERE, GROUP BY, HAVING, and ORDER BY?', 'multiple_choice', 'medium', 'SQL logically evaluates FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000516', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000504', 'Why does AVG(score) ignore NULL scores instead of treating them as zero, and how should missing scores be included as 0 if required?', 'multiple_choice', 'hard', 'SQL aggregate functions skip NULLs automatically; wrapping as AVG(COALESCE(score, 0)) treats missing values explicitly as 0.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000517', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000505', 'Unlike GROUP BY, what does an OVER (...) window function preserve in the query output?', 'multiple_choice', 'easy', 'Window functions compute aggregates or rankings across related partitions while retaining every individual input row without collapsing rows into one per group.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000518', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000505', 'Given scores [95, 95, 90] ordered descending, what rankings do RANK() and DENSE_RANK() assign to the score 90?', 'multiple_choice', 'medium', 'Both assign 1, 1 to the tied 95s; RANK() leaves a gap and assigns 3 to 90, while DENSE_RANK() leaves no gaps and assigns 2.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000519', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000505', 'Which clause inside OVER (...) splits rows into independent groups for window computation (such as top 3 scores per skill)?', 'multiple_choice', 'medium', 'PARTITION BY resets the window calculation for each distinct partition key, just as GROUP BY groups buckets.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000520', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000505', 'Why can LAG(score) OVER (ORDER BY attempt_date) NOT be placed directly inside a WHERE clause?', 'multiple_choice', 'hard', 'Window functions are evaluated logically after FROM/WHERE/GROUP BY/HAVING (during SELECT list processing), so filtering on a window result requires wrapping in a CTE or subquery.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000521', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000506', 'Which data structure do relational databases most commonly use for general equality and range-search indexes?', 'multiple_choice', 'easy', 'Balanced B-Tree / B+Tree indexes maintain sorted leaf pages supporting O(log N) lookups, prefix matches, and range scans.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000522', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000506', 'Given a composite B-Tree index on (skill_id, difficulty, created_at), which query predicate CANNOT effectively use the index prefix?', 'multiple_choice', 'medium', 'Filtering solely on WHERE difficulty = ''hard'' skips the leading column skill_id, preventing a leftmost B-Tree index seek.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000523', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000506', 'Why is WHERE created_at >= ''2026-01-01'' AND created_at < ''2027-01-01'' considered "sargable" while WHERE strftime(''%Y'', created_at) = ''2026'' is not?', 'multiple_choice', 'medium', 'Wrapping an indexed column in a function prevents the query planner from using B-Tree range bounds, forcing a full scan unless an expression index exists.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000524', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000506', 'What makes a "covering index" (index-only scan) substantially faster than a standard secondary index lookup?', 'multiple_choice', 'hard', 'A covering index includes every column referenced in SELECT and WHERE within the index itself, eliminating random disk/page lookups back to the main table heap.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1);

-- ------------------------------------------------------------------------------
-- SKILL_06: WEB DEVELOPMENT (24 Questions across Topics 601..606)
-- ------------------------------------------------------------------------------

INSERT OR IGNORE INTO questions (id, skill_id, topic_id, question_text, question_type, difficulty, explanation, marks, source_type, verification_status, approved_at, is_active) VALUES
  ('50000000-0000-4000-8000-000000000601', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000601', 'In standard DOM event propagation, in what order do the three event phases execute?', 'multiple_choice', 'easy', 'Events travel down from Window to target in Capture phase, fire at Target phase, and propagate back upward during Bubble phase.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000602', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000601', 'How does event delegation improve memory and setup efficiency on a dynamic list with hundreds of clickable rows?', 'multiple_choice', 'medium', 'Attaching a single listener to the shared parent container inspects event.target instead of binding hundreds of individual row listeners.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000603', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000601', 'What is the difference between event.preventDefault() and event.stopPropagation() in browser DOM handling?', 'multiple_choice', 'medium', 'preventDefault() cancels the browser''s built-in default action (like form submission), while stopPropagation() halts the event from continuing up or down ancestor listeners.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000604', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000601', 'Inside a delegated click handler on a button containing a nested <span> icon, how do event.target and event.currentTarget differ?', 'multiple_choice', 'hard', 'event.target points to the deepest clicked element (such as the <span>), whereas event.currentTarget always points to the element to which the listener is attached.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000605', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000602', 'What are the three mutually exclusive states of a JavaScript Promise?', 'multiple_choice', 'easy', 'A Promise starts pending and settles permanently into either fulfilled or rejected.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000606', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000602', 'When scheduling setTimeout(fn, 0) alongside Promise.resolve().then(g), which callback executes first after synchronous code finishes?', 'multiple_choice', 'medium', 'Promise callbacks live in the microtask queue, which is drained completely before the browser event loop advances to the next macrotask such as setTimeout.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000607', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000602', 'How does Promise.allSettled(promises) behave differently from Promise.all(promises) when one promise rejects?', 'multiple_choice', 'medium', 'Promise.all rejects immediately on the first rejection, whereas Promise.allSettled waits for every promise to settle and returns an array of status objects for all.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000608', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000602', 'In browser JavaScript, why does await fetch(url) NOT throw inside a try/catch block when the server responds with HTTP 404 or 500?', 'multiple_choice', 'hard', 'The Fetch API promise only rejects on network failures or aborted requests; HTTP error responses resolve normally with response.ok === false, requiring an explicit status check.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000609', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000603', 'Which HTTP status code distinguishes "not authenticated" from "authenticated but lacking required role permissions"?', 'multiple_choice', 'easy', '401 Unauthorized indicates missing/invalid authentication credentials, whereas 403 Forbidden indicates valid identity without sufficient authorization.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000610', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000603', 'According to HTTP semantics, which methods are expected to be idempotent when repeated identically?', 'multiple_choice', 'medium', 'GET, HEAD, PUT, and DELETE are defined as idempotent (repeating the identical request leaves server resource state equivalent), whereas POST is not idempotent.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000611', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000603', 'Why does a browser issue an automatic HTTP OPTIONS preflight request before sending certain cross-origin PUT or JSON POST calls?', 'multiple_choice', 'medium', 'Browsers send a CORS preflight OPTIONS request for non-simple cross-origin requests (e.g. custom headers like X-CSRF-Token or methods like PUT) to confirm server permission first.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000612', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000603', 'How do ETag and If-None-Match headers optimize REST API bandwidth?', 'multiple_choice', 'hard', 'The client caches the server''s ETag and sends it in If-None-Match; if unchanged, the server responds with 304 Not Modified and an empty body.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000613', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000604', 'In React, why must state updates involving arrays or objects create new references rather than mutating the existing object in place?', 'multiple_choice', 'easy', 'React compares previous and next state references using Object.is(); in-place mutation preserves the same reference, preventing re-renders.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000614', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000604', 'Why does calling setCount(count + 1) three times consecutively inside one React event handler normally increment count by only 1 unless functional updaters setCount(c => c + 1) are used?', 'multiple_choice', 'medium', 'Within a single render closure, count holds its snapshot value; functional updaters queue transformations against the latest pending state.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000615', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000604', 'When rendering dynamic lists in React, why can using the array index as key cause subtle input/state bugs when items are inserted or reordered?', 'multiple_choice', 'medium', 'React reconciles component identity by key; shifting items causes React to reuse old DOM/component state at index 0 for a different data record.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000616', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000604', 'Why should an Effect (useEffect) performing an asynchronous fetch return a cleanup function that aborts or ignores stale responses?', 'multiple_choice', 'hard', 'Fast parameter changes can cause an earlier slow request to resolve after a newer request, overwriting fresh UI state (race condition) unless canceled via AbortController or a stale flag.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000617', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000605', 'Why is storing session authentication tokens inside an HttpOnly cookie safer against XSS than storing them in localStorage?', 'multiple_choice', 'easy', 'JavaScript executing in the page (including injected XSS payloads) cannot read HttpOnly cookies via document.cookie, whereas localStorage is readable by any script on that origin.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000618', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000605', 'How does the Double-Submit CSRF protection pattern block Cross-Site Request Forgery even when session cookies are attached automatically?', 'multiple_choice', 'medium', 'A malicious third-party site cannot read the CSRF token cookie on the target origin to mirror it into the custom X-CSRF-Token request header.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000619', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000605', 'What primary browser attack vector does a strict Content-Security-Policy (CSP) restricting script-src mitigate?', 'multiple_choice', 'medium', 'CSP restricts where executable scripts may load from and blocks unauthorized inline scripts, providing defense-in-depth against Cross-Site Scripting (XSS).', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000620', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000605', 'When a web application must authenticate users inside a cross-site HTTPS iframe, why does SameSite=Lax drop the session cookie?', 'multiple_choice', 'hard', 'SameSite=Lax withholds cookies on third-party cross-site subrequests and iframe XHR/fetch calls; cross-site HTTPS contexts require SameSite=None combined with the Secure attribute.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),

  ('50000000-0000-4000-8000-000000000621', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000606', 'In the browser''s Critical Rendering Path, what blocks initial page painting until downloaded and parsed?', 'multiple_choice', 'easy', 'CSS stylesheets (CSSOM construction) and synchronous parser-blocking <script> tags without defer/async block rendering of affected DOM nodes.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000622', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000606', 'How does <script defer> differ from <script async> when loading external JavaScript bundles?', 'multiple_choice', 'medium', 'defer downloads in parallel and preserves script declaration order just before DOMContentLoaded, whereas async executes immediately upon download potentially out of order.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000623', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000606', 'Why should static Vite assets with content-hashed filenames use Cache-Control: public, max-age=31536000, immutable while index.html uses no-cache?', 'multiple_choice', 'medium', 'Hashed JS/CSS bundles change URLs whenever content changes so they can cache safely for a year, while index.html must revalidate to discover new bundle hashes.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1),
  ('50000000-0000-4000-8000-000000000624', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000606', 'Why do CSS animations of transform and opacity achieve smoother 60fps performance than animating top or left properties?', 'multiple_choice', 'hard', 'transform and opacity can run directly on the GPU compositor thread without triggering expensive Layout (reflow) and Paint stages on the main thread.', 1.0, 'curated', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1);

-- Options for SKILL_05 & SKILL_06 (48 questions x 4 = 192 options)
INSERT OR IGNORE INTO question_options (id, question_id, option_label, option_text, is_correct, display_order) VALUES
  ('51000000-0000-4000-8000-000000005011', '50000000-0000-4000-8000-000000000501', 'A', 'Atomicity', 1, 1),
  ('51000000-0000-4000-8000-000000005012', '50000000-0000-4000-8000-000000000501', 'B', 'Isolation', 0, 2),
  ('51000000-0000-4000-8000-000000005013', '50000000-0000-4000-8000-000000000501', 'C', 'Indexing', 0, 3),
  ('51000000-0000-4000-8000-000000005014', '50000000-0000-4000-8000-000000000501', 'D', 'Normalization', 0, 4),

  ('51000000-0000-4000-8000-000000005021', '50000000-0000-4000-8000-000000000502', 'A', 'TRUNCATE deletes only rows matching the primary key', 0, 1),
  ('51000000-0000-4000-8000-000000005022', '50000000-0000-4000-8000-000000000502', 'B', 'DELETE is row-logged DML supporting WHERE and triggers; TRUNCATE deallocates all table pages rapidly without WHERE', 1, 2),
  ('51000000-0000-4000-8000-000000005023', '50000000-0000-4000-8000-000000000502', 'C', 'DELETE drops the table schema definition permanently', 0, 3),
  ('51000000-0000-4000-8000-000000005024', '50000000-0000-4000-8000-000000000502', 'D', 'There is no behavioral difference in standard SQL', 0, 4),

  ('51000000-0000-4000-8000-000000005031', '50000000-0000-4000-8000-000000000503', 'A', 'Deletes all referencing child rows automatically', 0, 1),
  ('51000000-0000-4000-8000-000000005032', '50000000-0000-4000-8000-000000000503', 'B', 'Sets child foreign keys to NULL automatically', 0, 2),
  ('51000000-0000-4000-8000-000000005033', '50000000-0000-4000-8000-000000000503', 'C', 'Rejects deleting the parent row while any dependent child row still references it', 1, 3),
  ('51000000-0000-4000-8000-000000005034', '50000000-0000-4000-8000-000000000503', 'D', 'Drops the foreign key constraint upon deletion', 0, 4),

  ('51000000-0000-4000-8000-000000005041', '50000000-0000-4000-8000-000000000504', 'A', 'Lost update', 0, 1),
  ('51000000-0000-4000-8000-000000005042', '50000000-0000-4000-8000-000000000504', 'B', 'Dirty write', 0, 2),
  ('51000000-0000-4000-8000-000000005043', '50000000-0000-4000-8000-000000000504', 'C', 'Deadlock inversion', 0, 3),
  ('51000000-0000-4000-8000-000000005044', '50000000-0000-4000-8000-000000000504', 'D', 'Phantom Read', 1, 4),

  ('51000000-0000-4000-8000-000000005051', '50000000-0000-4000-8000-000000000505', 'A', 'The student row is included with NULL values populated for all attempts columns', 1, 1),
  ('51000000-0000-4000-8000-000000005052', '50000000-0000-4000-8000-000000000505', 'B', 'The student row is omitted from the result set', 0, 2),
  ('51000000-0000-4000-8000-000000005053', '50000000-0000-4000-8000-000000000505', 'C', 'SQL raises a foreign-key null exception', 0, 3),
  ('51000000-0000-4000-8000-000000005054', '50000000-0000-4000-8000-000000000505', 'D', 'Only attempts columns are returned', 0, 4),

  ('51000000-0000-4000-8000-000000005061', '50000000-0000-4000-8000-000000000506', 'A', 'Because SQL optimizes all LEFT JOINs with WHERE clauses into CROSS JOINs', 0, 1),
  ('51000000-0000-4000-8000-000000005062', '50000000-0000-4000-8000-000000000506', 'B', 'Because unmatched rows have NULL for a.status, failing a.status = ''submitted'' in WHERE and filtering them out', 1, 2),
  ('51000000-0000-4000-8000-000000005063', '50000000-0000-4000-8000-000000000506', 'C', 'Because string comparisons cannot run after ON clauses', 0, 3),
  ('51000000-0000-4000-8000-000000005064', '50000000-0000-4000-8000-000000000506', 'D', 'Because LEFT JOIN requires an ORDER BY clause to preserve NULLs', 0, 4),

  ('51000000-0000-4000-8000-000000005071', '50000000-0000-4000-8000-000000000507', 'A', 'M + N', 0, 1),
  ('51000000-0000-4000-8000-000000005072', '50000000-0000-4000-8000-000000000507', 'B', 'min(M, N)', 0, 2),
  ('51000000-0000-4000-8000-000000005073', '50000000-0000-4000-8000-000000000507', 'C', 'M * N', 1, 3),
  ('51000000-0000-4000-8000-000000005074', '50000000-0000-4000-8000-000000000507', 'D', 'max(M, N)', 0, 4),

  ('51000000-0000-4000-8000-000000005081', '50000000-0000-4000-8000-000000000508', 'A', 'NATURAL JOIN', 0, 1),
  ('51000000-0000-4000-8000-000000005082', '50000000-0000-4000-8000-000000000508', 'B', 'UNION DISTINCT', 0, 2),
  ('51000000-0000-4000-8000-000000005083', '50000000-0000-4000-8000-000000000508', 'C', 'CROSS APPLY without predicates', 0, 3),
  ('51000000-0000-4000-8000-000000005084', '50000000-0000-4000-8000-000000000508', 'D', 'A Self-Join aliasing the table twice (ON e.manager_id = m.id)', 1, 4),

  ('51000000-0000-4000-8000-000000005091', '50000000-0000-4000-8000-000000000509', 'A', 'WITH (Common Table Expression)', 1, 1),
  ('51000000-0000-4000-8000-000000005092', '50000000-0000-4000-8000-000000000509', 'B', 'CREATE TRIGGER', 0, 2),
  ('51000000-0000-4000-8000-000000005093', '50000000-0000-4000-8000-000000000509', 'C', 'DECLARE CURSOR', 0, 3),
  ('51000000-0000-4000-8000-000000005094', '50000000-0000-4000-8000-000000000509', 'D', 'ALTER VIEW', 0, 4),

  ('51000000-0000-4000-8000-000000005101', '50000000-0000-4000-8000-000000000510', 'A', 'Because subqueries cannot return nullable columns', 0, 1),
  ('51000000-0000-4000-8000-000000005102', '50000000-0000-4000-8000-000000000510', 'B', 'Because x <> NULL evaluates to UNKNOWN in three-valued logic, causing the whole NOT IN predicate never to be TRUE', 1, 2),
  ('51000000-0000-4000-8000-000000005103', '50000000-0000-4000-8000-000000000510', 'C', 'Because NULL resets the query index cursor', 0, 3),
  ('51000000-0000-4000-8000-000000005104', '50000000-0000-4000-8000-000000000510', 'D', 'Because NOT IN only works on string columns', 0, 4),

  ('51000000-0000-4000-8000-000000005111', '50000000-0000-4000-8000-000000000511', 'A', 'A correlated subquery cannot use aggregate functions', 0, 1),
  ('51000000-0000-4000-8000-000000005112', '50000000-0000-4000-8000-000000000511', 'B', 'An uncorrelated subquery must always run in a separate transaction', 0, 2),
  ('51000000-0000-4000-8000-000000005113', '50000000-0000-4000-8000-000000000511', 'C', 'A correlated subquery references outer query columns and evaluates per outer row, whereas a non-correlated subquery runs independently', 1, 3),
  ('51000000-0000-4000-8000-000000005114', '50000000-0000-4000-8000-000000000511', 'D', 'A correlated subquery may only appear inside INSERT statements', 0, 4),

  ('51000000-0000-4000-8000-000000005121', '50000000-0000-4000-8000-000000000512', 'A', 'A GROUP BY clause and a HAVING clause', 0, 1),
  ('51000000-0000-4000-8000-000000005122', '50000000-0000-4000-8000-000000000512', 'B', 'Two independent triggers', 0, 2),
  ('51000000-0000-4000-8000-000000005123', '50000000-0000-4000-8000-000000000512', 'C', 'A foreign key and a materialized view', 0, 3),
  ('51000000-0000-4000-8000-000000005124', '50000000-0000-4000-8000-000000000512', 'D', 'An anchor (base) query member and a recursive member referencing the CTE itself', 1, 4),

  ('51000000-0000-4000-8000-000000005131', '50000000-0000-4000-8000-000000000513', 'A', 'HAVING', 1, 1),
  ('51000000-0000-4000-8000-000000005132', '50000000-0000-4000-8000-000000000513', 'B', 'WHERE', 0, 2),
  ('51000000-0000-4000-8000-000000005133', '50000000-0000-4000-8000-000000000513', 'C', 'DISTINCT', 0, 3),
  ('51000000-0000-4000-8000-000000005134', '50000000-0000-4000-8000-000000000513', 'D', 'LIMIT', 0, 4),

  ('51000000-0000-4000-8000-000000005141', '50000000-0000-4000-8000-000000000514', 'A', '7 and 7', 0, 1),
  ('51000000-0000-4000-8000-000000005142', '50000000-0000-4000-8000-000000000514', 'B', '10 and 7', 1, 2),
  ('51000000-0000-4000-8000-000000005143', '50000000-0000-4000-8000-000000000514', 'C', '10 and 10', 0, 3),
  ('51000000-0000-4000-8000-000000005144', '50000000-0000-4000-8000-000000000514', 'D', '10 and 3', 0, 4),

  ('51000000-0000-4000-8000-000000005151', '50000000-0000-4000-8000-000000000515', 'A', 'SELECT -> FROM -> WHERE -> GROUP BY -> HAVING -> ORDER BY', 0, 1),
  ('51000000-0000-4000-8000-000000005152', '50000000-0000-4000-8000-000000000515', 'B', 'ORDER BY -> FROM -> SELECT -> WHERE -> GROUP BY -> HAVING', 0, 2),
  ('51000000-0000-4000-8000-000000005153', '50000000-0000-4000-8000-000000000515', 'C', 'FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY', 1, 3),
  ('51000000-0000-4000-8000-000000005154', '50000000-0000-4000-8000-000000000515', 'D', 'FROM -> GROUP BY -> WHERE -> SELECT -> HAVING -> ORDER BY', 0, 4),

  ('51000000-0000-4000-8000-000000005161', '50000000-0000-4000-8000-000000000516', 'A', 'AVG counts NULLs as negative one; use ABS(score)', 0, 1),
  ('51000000-0000-4000-8000-000000005162', '50000000-0000-4000-8000-000000000516', 'B', 'AVG fails with an error whenever any NULL exists', 0, 2),
  ('51000000-0000-4000-8000-000000005163', '50000000-0000-4000-8000-000000000516', 'C', 'AVG automatically converts NULLs into zero by default', 0, 3),
  ('51000000-0000-4000-8000-000000005164', '50000000-0000-4000-8000-000000000516', 'D', 'AVG skips NULLs in both numerator and denominator; use AVG(COALESCE(score, 0)) to count NULLs as 0', 1, 4),

  ('51000000-0000-4000-8000-000000005171', '50000000-0000-4000-8000-000000000517', 'A', 'Every individual row without collapsing rows into one summary row per group', 1, 1),
  ('51000000-0000-4000-8000-000000005172', '50000000-0000-4000-8000-000000000517', 'B', 'Only the highest row per partition', 0, 2),
  ('51000000-0000-4000-8000-000000005173', '50000000-0000-4000-8000-000000000517', 'C', 'Only distinct non-null column values', 0, 3),
  ('51000000-0000-4000-8000-000000005174', '50000000-0000-4000-8000-000000000517', 'D', 'Write-ahead transaction logs', 0, 4),

  ('51000000-0000-4000-8000-000000005181', '50000000-0000-4000-8000-000000000518', 'A', '2 and 2', 0, 1),
  ('51000000-0000-4000-8000-000000005182', '50000000-0000-4000-8000-000000000518', 'B', '3 and 2', 1, 2),
  ('51000000-0000-4000-8000-000000005183', '50000000-0000-4000-8000-000000000518', 'C', '2 and 3', 0, 3),
  ('51000000-0000-4000-8000-000000005184', '50000000-0000-4000-8000-000000000518', 'D', '3 and 3', 0, 4),

  ('51000000-0000-4000-8000-000000005191', '50000000-0000-4000-8000-000000000519', 'A', 'GROUP WITHIN', 0, 1),
  ('51000000-0000-4000-8000-000000005192', '50000000-0000-4000-8000-000000000519', 'B', 'SPLIT BY', 0, 2),
  ('51000000-0000-4000-8000-000000005193', '50000000-0000-4000-8000-000000000519', 'C', 'PARTITION BY', 1, 3),
  ('51000000-0000-4000-8000-000000005194', '50000000-0000-4000-8000-000000000519', 'D', 'SEGMENT ON', 0, 4),

  ('51000000-0000-4000-8000-000000005201', '50000000-0000-4000-8000-000000000520', 'A', 'Because LAG only operates inside UPDATE statements', 0, 1),
  ('51000000-0000-4000-8000-000000005202', '50000000-0000-4000-8000-000000000520', 'B', 'Because WHERE clauses cannot reference integer columns', 0, 2),
  ('51000000-0000-4000-8000-000000005203', '50000000-0000-4000-8000-000000000520', 'C', 'Because SQL forbids ORDER BY inside window clauses', 0, 3),
  ('51000000-0000-4000-8000-000000005204', '50000000-0000-4000-8000-000000000520', 'D', 'Because window functions execute logically after WHERE; filtering on their output requires an outer CTE or subquery', 1, 4),

  ('51000000-0000-4000-8000-000000005211', '50000000-0000-4000-8000-000000000521', 'A', 'B-Tree / B+Tree', 1, 1),
  ('51000000-0000-4000-8000-000000005212', '50000000-0000-4000-8000-000000000521', 'B', 'Doubly Linked List', 0, 2),
  ('51000000-0000-4000-8000-000000005213', '50000000-0000-4000-8000-000000000521', 'C', 'LIFO Stack', 0, 3),
  ('51000000-0000-4000-8000-000000005214', '50000000-0000-4000-8000-000000000521', 'D', 'Adjacency Matrix', 0, 4),

  ('51000000-0000-4000-8000-000000005221', '50000000-0000-4000-8000-000000000522', 'A', 'WHERE skill_id = ''SKILL_01''', 0, 1),
  ('51000000-0000-4000-8000-000000005222', '50000000-0000-4000-8000-000000000522', 'B', 'WHERE difficulty = ''hard'' (skips leading column skill_id)', 1, 2),
  ('51000000-0000-4000-8000-000000005223', '50000000-0000-4000-8000-000000000522', 'C', 'WHERE skill_id = ''SKILL_01'' AND difficulty = ''hard''', 0, 3),
  ('51000000-0000-4000-8000-000000005224', '50000000-0000-4000-8000-000000000522', 'D', 'WHERE skill_id = ''SKILL_01'' AND difficulty = ''hard'' AND created_at > ''2026-01-01''', 0, 4),

  ('51000000-0000-4000-8000-000000005231', '50000000-0000-4000-8000-000000000523', 'A', 'Because strftime runs twice per row in SQLite', 0, 1),
  ('51000000-0000-4000-8000-000000005232', '50000000-0000-4000-8000-000000000523', 'B', 'Because comparison operators cannot parse strings', 0, 2),
  ('51000000-0000-4000-8000-000000005233', '50000000-0000-4000-8000-000000000523', 'C', 'Because wrapping an indexed column in a function prevents the planner from seeking B-Tree index bounds', 1, 3),
  ('51000000-0000-4000-8000-000000005234', '50000000-0000-4000-8000-000000000523', 'D', 'Because date range queries ignore NULLs while strftime includes them', 0, 4),

  ('51000000-0000-4000-8000-000000005241', '50000000-0000-4000-8000-000000000524', 'A', 'It compresses the table on disk automatically', 0, 1),
  ('51000000-0000-4000-8000-000000005242', '50000000-0000-4000-8000-000000000524', 'B', 'It disables transaction locking on reads', 0, 2),
  ('51000000-0000-4000-8000-000000005243', '50000000-0000-4000-8000-000000000524', 'C', 'It forces parallel execution across CPU sockets', 0, 3),
  ('51000000-0000-4000-8000-000000005244', '50000000-0000-4000-8000-000000000524', 'D', 'All queried columns exist inside the index structure itself, avoiding random lookups into the main table heap', 1, 4),

  ('51000000-0000-4000-8000-000000006011', '50000000-0000-4000-8000-000000000601', 'A', 'Capture -> Target -> Bubble', 1, 1),
  ('51000000-0000-4000-8000-000000006012', '50000000-0000-4000-8000-000000000601', 'B', 'Bubble -> Target -> Capture', 0, 2),
  ('51000000-0000-4000-8000-000000006013', '50000000-0000-4000-8000-000000000601', 'C', 'Target -> Capture -> Bubble', 0, 3),
  ('51000000-0000-4000-8000-000000006014', '50000000-0000-4000-8000-000000000601', 'D', 'Bubble -> Capture -> Target', 0, 4),

  ('51000000-0000-4000-8000-000000006021', '50000000-0000-4000-8000-000000000602', 'A', 'It prevents all CSS reflows permanently', 0, 1),
  ('51000000-0000-4000-8000-000000006022', '50000000-0000-4000-8000-000000000602', 'B', 'A single listener on the parent container handles bubbled events for all current and future child rows', 1, 2),
  ('51000000-0000-4000-8000-000000006023', '50000000-0000-4000-8000-000000000602', 'C', 'It executes DOM callbacks on a background Web Worker thread', 0, 3),
  ('51000000-0000-4000-8000-000000006024', '50000000-0000-4000-8000-000000000602', 'D', 'It serializes click coordinates into localStorage', 0, 4),

  ('51000000-0000-4000-8000-000000006031', '50000000-0000-4000-8000-000000000603', 'A', 'Both stop ancestor listeners identically', 0, 1),
  ('51000000-0000-4000-8000-000000006032', '50000000-0000-4000-8000-000000000603', 'B', 'stopPropagation cancels browser navigation while preventDefault halts bubbling', 0, 2),
  ('51000000-0000-4000-8000-000000006033', '50000000-0000-4000-8000-000000000603', 'C', 'preventDefault suppresses the browser''s default action; stopPropagation stops DOM ancestor/descendant event propagation', 1, 3),
  ('51000000-0000-4000-8000-000000006034', '50000000-0000-4000-8000-000000000603', 'D', 'preventDefault detaches the element from the DOM tree', 0, 4),

  ('51000000-0000-4000-8000-000000006041', '50000000-0000-4000-8000-000000000604', 'A', 'currentTarget is the clicked inner <span> while target is the document root', 0, 1),
  ('51000000-0000-4000-8000-000000006042', '50000000-0000-4000-8000-000000000604', 'B', 'They are strictly identical references in modern browsers', 0, 2),
  ('51000000-0000-4000-8000-000000006043', '50000000-0000-4000-8000-000000000604', 'C', 'target is only set during capture phase', 0, 3),
  ('51000000-0000-4000-8000-000000006044', '50000000-0000-4000-8000-000000000604', 'D', 'target is the deepest element actually clicked (<span>), while currentTarget is the element holding the event listener', 1, 4),

  ('51000000-0000-4000-8000-000000006051', '50000000-0000-4000-8000-000000000605', 'A', 'pending, fulfilled, rejected', 1, 1),
  ('51000000-0000-4000-8000-000000006052', '50000000-0000-4000-8000-000000000605', 'B', 'queued, active, garbage-collected', 0, 2),
  ('51000000-0000-4000-8000-000000006053', '50000000-0000-4000-8000-000000000605', 'C', 'idle, streaming, closed', 0, 3),
  ('51000000-0000-4000-8000-000000006054', '50000000-0000-4000-8000-000000000605', 'D', 'draft, running, aborted', 0, 4),

  ('51000000-0000-4000-8000-000000006061', '50000000-0000-4000-8000-000000000606', 'A', 'setTimeout(fn, 0) always runs first because timer delay is zero', 0, 1),
  ('51000000-0000-4000-8000-000000006062', '50000000-0000-4000-8000-000000000606', 'B', 'Promise.then callback runs first because the microtask queue drains before the next macrotask', 1, 2),
  ('51000000-0000-4000-8000-000000006063', '50000000-0000-4000-8000-000000000606', 'C', 'Execution order is nondeterministic', 0, 3),
  ('51000000-0000-4000-8000-000000006064', '50000000-0000-4000-8000-000000000606', 'D', 'They execute simultaneously on separate JS threads', 0, 4),

  ('51000000-0000-4000-8000-000000006071', '50000000-0000-4000-8000-000000000607', 'A', 'Promise.allSettled cancels all other pending fetches automatically', 0, 1),
  ('51000000-0000-4000-8000-000000006072', '50000000-0000-4000-8000-000000000607', 'B', 'Promise.all waits for all rejections while Promise.allSettled fails fast', 0, 2),
  ('51000000-0000-4000-8000-000000006073', '50000000-0000-4000-8000-000000000607', 'C', 'Promise.all rejects immediately on first failure, whereas Promise.allSettled waits for all and reports each status', 1, 3),
  ('51000000-0000-4000-8000-000000006074', '50000000-0000-4000-8000-000000000607', 'D', 'Promise.allSettled ignores fulfilled values', 0, 4),

  ('51000000-0000-4000-8000-000000006081', '50000000-0000-4000-8000-000000000608', 'A', 'Because fetch retries 404s indefinitely', 0, 1),
  ('51000000-0000-4000-8000-000000006082', '50000000-0000-4000-8000-000000000608', 'B', 'Because try/catch cannot intercept async/await rejections', 0, 2),
  ('51000000-0000-4000-8000-000000006083', '50000000-0000-4000-8000-000000000608', 'C', 'Because HTTP 500 only sets status on the window object', 0, 3),
  ('51000000-0000-4000-8000-000000006084', '50000000-0000-4000-8000-000000000608', 'D', 'Because fetch only rejects on network/abort errors; valid HTTP 404/500 responses resolve with response.ok === false', 1, 4),

  ('51000000-0000-4000-8000-000000006091', '50000000-0000-4000-8000-000000000609', 'A', '401 Unauthorized vs 403 Forbidden', 1, 1),
  ('51000000-0000-4000-8000-000000006092', '50000000-0000-4000-8000-000000000609', 'B', '400 Bad Request vs 404 Not Found', 0, 2),
  ('51000000-0000-4000-8000-000000006093', '50000000-0000-4000-8000-000000000609', 'C', '409 Conflict vs 422 Unprocessable', 0, 3),
  ('51000000-0000-4000-8000-000000006094', '50000000-0000-4000-8000-000000000609', 'D', '302 Found vs 503 Unavailable', 0, 4),

  ('51000000-0000-4000-8000-000000006101', '50000000-0000-4000-8000-000000000610', 'A', 'POST and PATCH only', 0, 1),
  ('51000000-0000-4000-8000-000000006102', '50000000-0000-4000-8000-000000000610', 'B', 'GET, HEAD, PUT, and DELETE', 1, 2),
  ('51000000-0000-4000-8000-000000006103', '50000000-0000-4000-8000-000000000610', 'C', 'POST and CONNECT', 0, 3),
  ('51000000-0000-4000-8000-000000006104', '50000000-0000-4000-8000-000000000610', 'D', 'GET only', 0, 4),

  ('51000000-0000-4000-8000-000000006111', '50000000-0000-4000-8000-000000000611', 'A', 'To compress the JSON request body with gzip', 0, 1),
  ('51000000-0000-4000-8000-000000006112', '50000000-0000-4000-8000-000000000611', 'B', 'To negotiate TLS 1.3 cipher suites', 0, 2),
  ('51000000-0000-4000-8000-000000006113', '50000000-0000-4000-8000-000000000611', 'C', 'To verify CORS server permission for non-simple cross-origin methods or headers before sending the actual request', 1, 3),
  ('51000000-0000-4000-8000-000000006114', '50000000-0000-4000-8000-000000000611', 'D', 'To invalidate expired HttpOnly cookies', 0, 4),

  ('51000000-0000-4000-8000-000000006121', '50000000-0000-4000-8000-000000000612', 'A', 'They encrypt REST payloads end-to-end', 0, 1),
  ('51000000-0000-4000-8000-000000006122', '50000000-0000-4000-8000-000000000612', 'B', 'They upgrade HTTP/1.1 connections into WebSockets', 0, 2),
  ('51000000-0000-4000-8000-000000006123', '50000000-0000-4000-8000-000000000612', 'C', 'They split large payloads into chunked responses', 0, 3),
  ('51000000-0000-4000-8000-000000006124', '50000000-0000-4000-8000-000000000612', 'D', 'They enable conditional caching returning 304 Not Modified with no body when the resource ETag is unchanged', 1, 4),

  ('51000000-0000-4000-8000-000000006131', '50000000-0000-4000-8000-000000000613', 'A', 'React checks reference equality (Object.is); mutating in-place keeps the same reference and skips re-rendering', 1, 1),
  ('51000000-0000-4000-8000-000000006132', '50000000-0000-4000-8000-000000000613', 'B', 'JavaScript arrays passed to useState are automatically frozen with Object.freeze', 0, 2),
  ('51000000-0000-4000-8000-000000006133', '50000000-0000-4000-8000-000000000613', 'C', 'JSON.stringify runs on every state object', 0, 3),
  ('51000000-0000-4000-8000-000000006134', '50000000-0000-4000-8000-000000000613', 'D', 'Mutable updates crash the browser DOM parser', 0, 4),

  ('51000000-0000-4000-8000-000000006141', '50000000-0000-4000-8000-000000000614', 'A', 'React drops duplicate setState calls silently', 0, 1),
  ('51000000-0000-4000-8000-000000006142', '50000000-0000-4000-8000-000000000614', 'B', 'Because count holds the current render''s constant snapshot; functional updaters receive the latest queued state', 1, 2),
  ('51000000-0000-4000-8000-000000006143', '50000000-0000-4000-8000-000000000614', 'C', 'Event handlers only permit one state hook call per click', 0, 3),
  ('51000000-0000-4000-8000-000000006144', '50000000-0000-4000-8000-000000000614', 'D', 'Functional updaters execute synchronously outside React''s batching queue', 0, 4),

  ('51000000-0000-4000-8000-000000006151', '50000000-0000-4000-8000-000000000615', 'A', 'Because array indices cannot be numbers in JSX', 0, 1),
  ('51000000-0000-4000-8000-000000006152', '50000000-0000-4000-8000-000000000615', 'B', 'Because browsers disallow numeric data attributes', 0, 2),
  ('51000000-0000-4000-8000-000000006153', '50000000-0000-4000-8000-000000000615', 'C', 'Because reordering shifts indices, causing React to bind stale component/DOM state to the wrong item', 1, 3),
  ('51000000-0000-4000-8000-000000006154', '50000000-0000-4000-8000-000000000615', 'D', 'Because numeric keys disable CSS styling', 0, 4),

  ('51000000-0000-4000-8000-000000006161', '50000000-0000-4000-8000-000000000616', 'A', 'To ensure fetch caches responses inside IndexedDB', 0, 1),
  ('51000000-0000-4000-8000-000000006162', '50000000-0000-4000-8000-000000000616', 'B', 'To satisfy strict TypeScript return rules only', 0, 2),
  ('51000000-0000-4000-8000-000000006163', '50000000-0000-4000-8000-000000000616', 'C', 'Because React executes cleanups in parallel threads', 0, 3),
  ('51000000-0000-4000-8000-000000006164', '50000000-0000-4000-8000-000000000616', 'D', 'To prevent slower outdated responses from resolving late and overwriting newer state (race condition)', 1, 4),

  ('51000000-0000-4000-8000-000000006171', '50000000-0000-4000-8000-000000000617', 'A', 'HttpOnly cookies cannot be read by JavaScript (mitigating XSS token theft), unlike localStorage', 1, 1),
  ('51000000-0000-4000-8000-000000006172', '50000000-0000-4000-8000-000000000617', 'B', 'HttpOnly cookies encrypt themselves using the user''s password', 0, 2),
  ('51000000-0000-4000-8000-000000006173', '50000000-0000-4000-8000-000000000617', 'C', 'localStorage is cleared every 5 seconds by browsers', 0, 3),
  ('51000000-0000-4000-8000-000000006174', '50000000-0000-4000-8000-000000000617', 'D', 'Cookies bypass TLS encryption entirely', 0, 4),

  ('51000000-0000-4000-8000-000000006181', '50000000-0000-4000-8000-000000000618', 'A', 'It prevents GET requests from reaching the server', 0, 1),
  ('51000000-0000-4000-8000-000000006182', '50000000-0000-4000-8000-000000000618', 'B', 'A cross-site attacker cannot read the CSRF cookie under Same-Origin Policy to copy it into the custom X-CSRF-Token header', 1, 2),
  ('51000000-0000-4000-8000-000000006183', '50000000-0000-4000-8000-000000000618', 'C', 'It blocks JavaScript execution globally across tabs', 0, 3),
  ('51000000-0000-4000-8000-000000006184', '50000000-0000-4000-8000-000000000618', 'D', 'It hashes the HTML form body before POSTing', 0, 4),

  ('51000000-0000-4000-8000-000000006191', '50000000-0000-4000-8000-000000000619', 'A', 'SQL Injection on PostgreSQL', 0, 1),
  ('51000000-0000-4000-8000-000000006192', '50000000-0000-4000-8000-000000000619', 'B', 'ARP cache poisoning on LAN', 0, 2),
  ('51000000-0000-4000-8000-000000006193', '50000000-0000-4000-8000-000000000619', 'C', 'Cross-Site Scripting (XSS) from untrusted external or inline scripts', 1, 3),
  ('51000000-0000-4000-8000-000000006194', '50000000-0000-4000-8000-000000000619', 'D', 'SYN flood denial-of-service packets', 0, 4),

  ('51000000-0000-4000-8000-000000006201', '50000000-0000-4000-8000-000000000620', 'A', 'Because SameSite=Lax automatically deletes cookies inside iframes', 0, 1),
  ('51000000-0000-4000-8000-000000006202', '50000000-0000-4000-8000-000000000620', 'B', 'Because HTTPS disables Lax cookies completely', 0, 2),
  ('51000000-0000-4000-8000-000000006203', '50000000-0000-4000-8000-000000000620', 'C', 'Because iframes strip all Set-Cookie headers regardless of flags', 0, 3),
  ('51000000-0000-4000-8000-000000006204', '50000000-0000-4000-8000-000000000620', 'D', 'Because SameSite=Lax withholds cookies on cross-site subrequests/iframes; cross-site HTTPS iframes require SameSite=None; Secure', 1, 4),

  ('51000000-0000-4000-8000-000000006211', '50000000-0000-4000-8000-000000000621', 'A', 'CSS stylesheets (CSSOM) and synchronous parser-blocking <script> tags', 1, 1),
  ('51000000-0000-4000-8000-000000006212', '50000000-0000-4000-8000-000000000621', 'B', 'Alt attributes on <img> tags', 0, 2),
  ('51000000-0000-4000-8000-000000006213', '50000000-0000-4000-8000-000000000621', 'C', 'HTML comments inside <footer>', 0, 3),
  ('51000000-0000-4000-8000-000000006214', '50000000-0000-4000-8000-000000000621', 'D', 'JSON data stored in sessionStorage', 0, 4),

  ('51000000-0000-4000-8000-000000006221', '50000000-0000-4000-8000-000000000622', 'A', 'async delays execution until after window.onload while defer runs immediately', 0, 1),
  ('51000000-0000-4000-8000-000000006222', '50000000-0000-4000-8000-000000000622', 'B', 'defer preserves document order and executes after HTML parsing before DOMContentLoaded; async executes immediately when downloaded', 1, 2),
  ('51000000-0000-4000-8000-000000006223', '50000000-0000-4000-8000-000000000622', 'C', 'async blocks HTML parsing while downloading', 0, 3),
  ('51000000-0000-4000-8000-000000006224', '50000000-0000-4000-8000-000000000622', 'D', 'There is no difference in modern browsers', 0, 4),

  ('51000000-0000-4000-8000-000000006231', '50000000-0000-4000-8000-000000000623', 'A', 'Because browsers refuse to parse HTML if max-age is set', 0, 1),
  ('51000000-0000-4000-8000-000000006232', '50000000-0000-4000-8000-000000000623', 'B', 'Because immutable means the user cannot clear browser history', 0, 2),
  ('51000000-0000-4000-8000-000000006233', '50000000-0000-4000-8000-000000000623', 'C', 'Hashed assets get new filenames on every change so long caching is safe, while index.html must revalidate to reference new bundles', 1, 3),
  ('51000000-0000-4000-8000-000000006234', '50000000-0000-4000-8000-000000000623', 'D', 'Because CDNs cannot gzip HTML files', 0, 4),

  ('51000000-0000-4000-8000-000000006241', '50000000-0000-4000-8000-000000000624', 'A', 'Because transform skips CSS specificity rules', 0, 1),
  ('51000000-0000-4000-8000-000000006242', '50000000-0000-4000-8000-000000000624', 'B', 'Because top/left bypass GPU memory completely', 0, 2),
  ('51000000-0000-4000-8000-000000006243', '50000000-0000-4000-8000-000000000624', 'C', 'Because opacity automatically creates a WebGL canvas', 0, 3),
  ('51000000-0000-4000-8000-000000006244', '50000000-0000-4000-8000-000000000624', 'D', 'Because transform and opacity are composited on the GPU without triggering main-thread Layout (reflow) or Paint', 1, 4);

-- Provenance metadata for all 144 curated verified questions
INSERT OR IGNORE INTO question_sources (id, question_id, source_name, source_url, source_type, license_information, attribution_notes)
SELECT
  replace(q.id, '50000000-', '52000000-'),
  q.id,
  'CareerPath AI Original Academic Curriculum',
  NULL,
  'curated',
  'Original Project Curriculum (CC-BY-SA-4.0 / Internal Academic Use)',
  'Verified non-duplicate diagnostic item authored across the 6 approved engineering domains and 36 topics.'
FROM questions q
WHERE q.id LIKE '50000000-0000-4000-8000-%';
