// Structured 14-module SQL curriculum + 28 deterministic PostgreSQL practice exercises

const SQL_MODULES = [
    {
        id: 'sql_fundamentals',
        order: 1,
        title: 'SQL Fundamentals',
        difficulty: 'Beginner',
        estimatedMinutes: 12,
        databaseId: 'company',
        introduction: 'Relational databases store structured data in tables made of rows (records) and columns (attributes). SQL (Structured Query Language) is the declarative language used to query, transform, and manage relational data.',
        concepts: [
            {
                heading: 'Tables, Primary Keys & Foreign Keys',
                body: 'Every table models one entity (such as employees or departments). A Primary Key uniquely identifies each row, while a Foreign Key links rows across tables to enforce referential integrity.'
            },
            {
                heading: 'Declarative Query Thinking',
                body: 'In SQL you describe WHAT result set you want rather than writing step-by-step loops. The PostgreSQL planner determines how to fetch and combine rows efficiently.'
            },
            {
                heading: 'Logical Execution Order',
                body: 'Even though you write SELECT first, SQL evaluates clauses logically in this order: FROM -> JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> DISTINCT -> ORDER BY -> LIMIT.'
            }
        ],
        syntaxExamples: [
            {
                title: 'Inspecting a Table',
                sql: 'SELECT employee_id, employee_name, role_title\nFROM employees\nLIMIT 5;'
            }
        ],
        interactiveQuery: 'SELECT department_id, department_name, location\nFROM departments;',
        expectedOutputSummary: 'Returns all 6 corporate departments with their IDs, names, and office locations.',
        commonMistakes: [
            'Forgetting that SQL keywords are case-insensitive, while string literal values inside single quotes ARE case-sensitive in PostgreSQL.',
            'Using double quotes around string literals instead of single quotes (double quotes refer to identifiers in PostgreSQL).'
        ]
    },
    {
        id: 'select_from',
        order: 2,
        title: 'SELECT and FROM',
        difficulty: 'Beginner',
        estimatedMinutes: 15,
        databaseId: 'company',
        introduction: 'The FROM clause identifies the source table, and the SELECT clause chooses which columns, expressions, or aliases appear in the final output.',
        concepts: [
            {
                heading: 'Column Projection & Aliases',
                body: 'Selecting only the columns you need improves clarity and performance. Use AS to give computed expressions readable column names.'
            },
            {
                heading: 'Eliminating Duplicates with DISTINCT',
                body: 'DISTINCT removes duplicate rows from the projected output set after SELECT evaluates.'
            }
        ],
        syntaxExamples: [
            {
                title: 'Computed Column with Alias',
                sql: 'SELECT employee_name, salary, ROUND(salary / 12, 2) AS monthly_salary\nFROM employees;'
            },
            {
                title: 'Unique Values with DISTINCT',
                sql: 'SELECT DISTINCT location\nFROM departments;'
            }
        ],
        interactiveQuery: 'SELECT DISTINCT location\nFROM departments\nORDER BY location;',
        expectedOutputSummary: 'Returns the 5 distinct office cities (Bengaluru, Chennai, Hyderabad, Mumbai, Pune), removing the duplicate Bengaluru row.',
        commonMistakes: [
            'Using SELECT * in production queries when only 2 or 3 columns are required.',
            'Expecting DISTINCT to apply to only one column when it always deduplicates the entire row combination.'
        ]
    },
    {
        id: 'where_filtering',
        order: 3,
        title: 'WHERE and Filtering',
        difficulty: 'Beginner',
        estimatedMinutes: 18,
        databaseId: 'company',
        introduction: 'The WHERE clause evaluates a boolean predicate for every row coming out of FROM and keeps only matching rows before SELECT runs.',
        concepts: [
            {
                heading: 'Comparison & Logical Operators',
                body: 'Combine predicates with AND, OR, NOT, BETWEEN, IN, and pattern matching (LIKE / ILIKE in PostgreSQL).'
            },
            {
                heading: 'Three-Valued NULL Logic',
                body: 'NULL represents an unknown or missing value. Never write column = NULL; always use IS NULL or IS NOT NULL.'
            }
        ],
        syntaxExamples: [
            {
                title: 'Filtering with AND & Comparison',
                sql: 'SELECT employee_name, salary\nFROM employees\nWHERE department_id = 1 AND salary >= 100000;'
            },
            {
                title: 'Checking NULL Safely',
                sql: 'SELECT employee_name, role_title\nFROM employees\nWHERE manager_id IS NULL;'
            }
        ],
        interactiveQuery: 'SELECT employee_name, role_title, salary\nFROM employees\nWHERE department_id = 1 AND salary > 90000\nORDER BY salary DESC;',
        expectedOutputSummary: 'Filters the 18 employees down to the 4 Engineering employees earning above 90,000, sorted highest first.',
        commonMistakes: [
            'Writing WHERE manager_id = NULL (always evaluates to UNKNOWN and returns 0 rows) instead of IS NULL.',
            'Mixing AND and OR without parentheses, causing unexpected operator precedence.'
        ]
    },
    {
        id: 'sorting_limiting',
        order: 4,
        title: 'Sorting and Limiting',
        difficulty: 'Beginner',
        estimatedMinutes: 14,
        databaseId: 'company',
        introduction: 'SQL tables have no guaranteed physical row order. Use ORDER BY to sort results deterministically and LIMIT / OFFSET to slice top-N or paginated outputs.',
        concepts: [
            {
                heading: 'Multi-Column Sorting',
                body: 'ORDER BY department_id ASC, salary DESC sorts first by department ascending, then breaks ties by highest salary first.'
            },
            {
                heading: 'Top-N & Pagination',
                body: 'LIMIT caps how many rows are returned after sorting completes; OFFSET skips leading rows for pagination.'
            }
        ],
        syntaxExamples: [
            {
                title: 'Top 5 Highest Paid Employees',
                sql: 'SELECT employee_name, salary\nFROM employees\nORDER BY salary DESC\nLIMIT 5;'
            }
        ],
        interactiveQuery: 'SELECT employee_name, role_title, salary\nFROM employees\nORDER BY salary DESC\nLIMIT 5;',
        expectedOutputSummary: 'Sorts all 18 employees by salary descending and truncates the output to the top 5 earners.',
        commonMistakes: [
            'Using LIMIT without ORDER BY—resulting in arbitrary, non-deterministic rows.',
            'Forgetting NULLS LAST when sorting nullable columns descending in PostgreSQL.'
        ]
    },
    {
        id: 'aggregate_functions',
        order: 5,
        title: 'Aggregate Functions',
        difficulty: 'Beginner',
        estimatedMinutes: 16,
        databaseId: 'company',
        introduction: 'Aggregate functions collapse multiple rows into a single summary value: COUNT, SUM, AVG, MIN, and MAX.',
        concepts: [
            {
                heading: 'COUNT(*) vs COUNT(column)',
                body: 'COUNT(*) counts every row including NULLs, whereas COUNT(column) ignores rows where that column is NULL.'
            },
            {
                heading: 'Combining Aggregates',
                body: 'Compute headcount, payroll totals, averages, and extremes in a single scan over the filtered table.'
            }
        ],
        syntaxExamples: [
            {
                title: 'Company Payroll Summary',
                sql: 'SELECT COUNT(*) AS total_employees, SUM(salary) AS total_payroll, ROUND(AVG(salary), 2) AS avg_salary, MIN(salary) AS min_salary, MAX(salary) AS max_salary\nFROM employees;'
            }
        ],
        interactiveQuery: 'SELECT COUNT(*) AS total_employees, SUM(salary) AS total_payroll, ROUND(AVG(salary), 2) AS avg_salary, MAX(salary) AS highest_salary\nFROM employees;',
        expectedOutputSummary: 'Aggregates all 18 employee rows into a single summary row with headcount, payroll sum, average, and maximum salary.',
        commonMistakes: [
            'Using an aggregate function directly inside a WHERE clause (aggregates belong in SELECT or HAVING).',
            'Assuming AVG(column) treats NULL values as 0—PostgreSQL skips NULLs when averaging.'
        ]
    },
    {
        id: 'group_by_having',
        order: 6,
        title: 'GROUP BY and HAVING',
        difficulty: 'Intermediate',
        estimatedMinutes: 20,
        databaseId: 'company',
        introduction: 'GROUP BY partitions rows into buckets sharing the same key values so aggregate functions run per group. HAVING then filters those aggregated groups.',
        concepts: [
            {
                heading: 'WHERE vs HAVING',
                body: 'WHERE filters individual rows BEFORE grouping. HAVING filters grouped summaries AFTER aggregates are computed.'
            },
            {
                heading: 'GROUP BY Rule',
                body: 'Every non-aggregated column in SELECT must appear in the GROUP BY clause.'
            }
        ],
        syntaxExamples: [
            {
                title: 'Departments With Average Salary Above 100k',
                sql: 'SELECT department_id, COUNT(*) AS headcount, ROUND(AVG(salary), 2) AS avg_salary\nFROM employees\nWHERE department_id IS NOT NULL\nGROUP BY department_id\nHAVING AVG(salary) > 100000\nORDER BY avg_salary DESC;'
            }
        ],
        interactiveQuery: 'SELECT department_id, COUNT(*) AS headcount, ROUND(AVG(salary), 2) AS avg_salary\nFROM employees\nWHERE department_id IS NOT NULL\nGROUP BY department_id\nHAVING COUNT(*) >= 3\nORDER BY avg_salary DESC;',
        expectedOutputSummary: 'Groups employees by department, filters out small departments (< 3 people), and orders qualifying groups by average salary.',
        commonMistakes: [
            'Selecting a non-grouped column (like employee_name) alongside GROUP BY department_id.',
            'Putting row-level conditions in HAVING instead of WHERE, which forces unnecessary grouping work.'
        ]
    },
    {
        id: 'joins',
        order: 7,
        title: 'Joins',
        difficulty: 'Intermediate',
        estimatedMinutes: 25,
        databaseId: 'company',
        introduction: 'Joins combine related rows across multiple tables using matching keys. Mastering INNER, LEFT, RIGHT, FULL OUTER, and SELF joins is essential for real-world SQL.',
        concepts: [
            {
                heading: 'INNER JOIN',
                body: 'Returns only pairs of rows that match the ON condition in both tables.'
            },
            {
                heading: 'LEFT, RIGHT & FULL OUTER JOIN',
                body: 'Outer joins preserve unmatched rows from the left, right, or both tables, filling missing columns with NULL.'
            },
            {
                heading: 'SELF JOIN',
                body: 'Joins a table to itself using two distinct aliases—ideal for employee-to-manager hierarchies.'
            }
        ],
        syntaxExamples: [
            {
                title: 'Employees with Department Names (LEFT JOIN)',
                sql: 'SELECT e.employee_name, d.department_name, e.salary\nFROM employees e\nLEFT JOIN departments d ON e.department_id = d.department_id\nORDER BY e.employee_id;'
            },
            {
                title: 'Employee-Manager Hierarchy (SELF JOIN)',
                sql: 'SELECT e.employee_name AS employee, m.employee_name AS manager\nFROM employees e\nLEFT JOIN employees m ON e.manager_id = m.employee_id;'
            }
        ],
        interactiveQuery: 'SELECT e.employee_name, d.department_name, e.salary\nFROM employees e\nLEFT JOIN departments d ON e.department_id = d.department_id\nORDER BY e.salary DESC;',
        expectedOutputSummary: 'Joins employees with departments, preserving Tanvi Kulkarni even though her department_id is NULL.',
        commonMistakes: [
            'Placing a right-table filter in WHERE after a LEFT JOIN, which silently turns it into an INNER JOIN.',
            'Forgetting table aliases when two joined tables share a column name like department_id.'
        ]
    },
    {
        id: 'subqueries',
        order: 8,
        title: 'Subqueries',
        difficulty: 'Intermediate',
        estimatedMinutes: 22,
        databaseId: 'company',
        introduction: 'A subquery is a query nested inside another SQL query—used in WHERE, FROM, or SELECT to compare against dynamic values, filter with IN/EXISTS, or build derived tables.',
        concepts: [
            {
                heading: 'Scalar & List Subqueries',
                body: 'A scalar subquery returns one value (e.g., overall AVG(salary)); a list subquery works with IN or NOT IN.'
            },
            {
                heading: 'Correlated Subqueries & EXISTS',
                body: 'A correlated subquery references a column from the outer row. EXISTS short-circuits as soon as a single matching row is found.'
            }
        ],
        syntaxExamples: [
            {
                title: 'Employees Earning Above Company Average',
                sql: 'SELECT employee_name, salary\nFROM employees\nWHERE salary > (SELECT AVG(salary) FROM employees)\nORDER BY salary DESC;'
            }
        ],
        interactiveQuery: 'SELECT employee_name, role_title, salary\nFROM employees\nWHERE salary > (SELECT AVG(salary) FROM employees)\nORDER BY salary DESC;',
        expectedOutputSummary: 'Evaluates the inner average salary first, then returns all employees earning strictly above that threshold.',
        commonMistakes: [
            'Using NOT IN on a subquery that can return NULL—causing the entire outer WHERE predicate to return 0 rows. Prefer NOT EXISTS.'
        ]
    },
    {
        id: 'constraints',
        order: 9,
        title: 'Constraints',
        difficulty: 'Intermediate',
        estimatedMinutes: 16,
        databaseId: 'company',
        introduction: 'Constraints enforce data quality directly inside PostgreSQL so invalid, duplicate, or orphaned records can never enter your tables.',
        concepts: [
            {
                heading: 'Core Constraint Types',
                body: 'PRIMARY KEY (unique + not null), FOREIGN KEY (referential integrity), UNIQUE, NOT NULL, CHECK (domain rules), and DEFAULT.'
            }
        ],
        syntaxExamples: [
            {
                title: 'Creating a Table with Constraints',
                sql: 'CREATE TABLE training_sessions (\n  session_id SERIAL PRIMARY KEY,\n  employee_id INT NOT NULL REFERENCES employees(employee_id),\n  hours NUMERIC(4,1) NOT NULL CHECK (hours > 0 AND hours <= 12),\n  topic VARCHAR(100) NOT NULL\n);'
            }
        ],
        interactiveQuery: "SELECT tc.table_name, tc.constraint_name, tc.constraint_type\nFROM information_schema.table_constraints tc\nWHERE tc.table_schema = 'public'\nORDER BY tc.table_name, tc.constraint_type;",
        expectedOutputSummary: 'Inspects all active PRIMARY KEY, FOREIGN KEY, UNIQUE, and CHECK constraints defined on the current PostgreSQL database.',
        commonMistakes: [
            'Relying only on frontend form validation instead of enforcing UNIQUE, CHECK, and FOREIGN KEY constraints at the database level.'
        ]
    },
    {
        id: 'ddl_dml',
        order: 10,
        title: 'DDL and DML',
        difficulty: 'Intermediate',
        estimatedMinutes: 18,
        databaseId: 'company',
        introduction: 'DDL (Data Definition Language: CREATE, ALTER, DROP) defines database structure, while DML (Data Manipulation Language: INSERT, UPDATE, DELETE) modifies rows safely inside your personal sandbox.',
        concepts: [
            {
                heading: 'Safe UPDATE & DELETE',
                body: 'Always preview affected rows with a SELECT using the exact same WHERE clause before running UPDATE or DELETE. Use RETURNING in PostgreSQL to inspect modified rows immediately.'
            }
        ],
        syntaxExamples: [
            {
                title: 'INSERT with RETURNING',
                sql: "INSERT INTO departments (department_id, department_name, location, budget_code)\nVALUES (7, 'AI Research', 'Bengaluru', 'AIR-07')\nRETURNING *;"
            }
        ],
        interactiveQuery: "UPDATE employees\nSET salary = salary + 2000\nWHERE department_id = 5\nRETURNING employee_id, employee_name, salary;",
        expectedOutputSummary: 'Increases Human Resources salaries by 2,000 in your isolated sandbox and returns the updated rows immediately. Use Reset Database anytime to restore original values.',
        commonMistakes: [
            'Running UPDATE or DELETE without a WHERE clause, unintentionally modifying every row in the table.'
        ]
    },
    {
        id: 'views',
        order: 11,
        title: 'Views',
        difficulty: 'Intermediate',
        estimatedMinutes: 15,
        databaseId: 'company',
        introduction: 'A VIEW is a saved, named SQL query that behaves like a virtual table—simplifying complex joins and restricting which columns downstream consumers see.',
        concepts: [
            {
                heading: 'Abstraction & Security',
                body: 'Views hide multi-table joins behind a clean interface and let teams expose non-sensitive columns without duplicating data.'
            }
        ],
        syntaxExamples: [
            {
                title: 'Creating and Querying a View',
                sql: 'CREATE OR REPLACE VIEW v_engineering_team AS\nSELECT e.employee_id, e.employee_name, e.role_title, e.salary\nFROM employees e\nJOIN departments d ON e.department_id = d.department_id\nWHERE d.department_name = \'Engineering\';\n\nSELECT * FROM v_engineering_team ORDER BY salary DESC;'
            }
        ],
        interactiveQuery: "CREATE OR REPLACE VIEW v_active_projects AS\nSELECT p.project_name, d.department_name, p.budget\nFROM projects p\nJOIN departments d ON p.department_id = d.department_id\nWHERE p.status = 'active';\n\nSELECT * FROM v_active_projects ORDER BY budget DESC;",
        expectedOutputSummary: 'Creates a reusable view of active projects with department names and queries it sorted by budget descending.',
        commonMistakes: [
            'Thinking a regular VIEW caches data physically (use MATERIALIZED VIEW when precomputed storage is needed).'
        ]
    },
    {
        id: 'indexes',
        order: 12,
        title: 'Indexes',
        difficulty: 'Advanced',
        estimatedMinutes: 20,
        databaseId: 'ecommerce',
        introduction: 'Indexes (most commonly B-Tree in PostgreSQL) allow the database to locate matching rows in logarithmic time instead of scanning every row sequentially.',
        concepts: [
            {
                heading: 'Read Speed vs Write Overhead',
                body: 'Every index accelerates matching WHERE, JOIN, and ORDER BY queries, but slightly increases INSERT/UPDATE cost and disk space.'
            },
            {
                heading: 'EXPLAIN Query Plans',
                body: 'Use EXPLAIN to inspect whether PostgreSQL chooses a Sequential Scan, Index Scan, or Hash Join.'
            }
        ],
        syntaxExamples: [
            {
                title: 'Creating a Composite Index & Inspecting Plan',
                sql: 'CREATE INDEX IF NOT EXISTS idx_orders_customer_status ON orders(customer_id, status);\nEXPLAIN SELECT * FROM orders WHERE customer_id = 2 AND status = \'delivered\';'
            }
        ],
        interactiveQuery: "CREATE INDEX IF NOT EXISTS idx_emp_dept_salary ON employees(department_id, salary DESC);\nEXPLAIN SELECT employee_name, salary FROM employees WHERE department_id = 1 ORDER BY salary DESC;",
        expectedOutputSummary: 'Creates a composite B-Tree index and outputs the genuine PostgreSQL execution plan from PGlite.',
        commonMistakes: [
            'Wrapping an indexed column in a function (like LOWER(email) = ...) without an expression index, preventing B-Tree index use.'
        ]
    },
    {
        id: 'transactions',
        order: 13,
        title: 'Transactions',
        difficulty: 'Advanced',
        estimatedMinutes: 18,
        databaseId: 'banking',
        introduction: 'Transactions group multiple SQL statements into a single atomic unit (ACID: Atomicity, Consistency, Isolation, Durability) using BEGIN, COMMIT, ROLLBACK, and SAVEPOINT.',
        concepts: [
            {
                heading: 'Atomic Transfers',
                body: 'When transferring funds between bank accounts, debiting Account A and crediting Account B must either both succeed or both roll back.'
            }
        ],
        syntaxExamples: [
            {
                title: 'Atomic Transfer with ROLLBACK Demo',
                sql: 'BEGIN;\nUPDATE accounts SET balance = balance - 10000 WHERE account_id = 101;\nUPDATE accounts SET balance = balance + 10000 WHERE account_id = 103;\nROLLBACK;\nSELECT account_id, balance FROM accounts WHERE account_id IN (101, 103) ORDER BY account_id;'
            }
        ],
        interactiveQuery: 'BEGIN;\nUPDATE employees SET salary = salary + 50000 WHERE employee_id = 104;\nROLLBACK;\nSELECT employee_id, employee_name, salary FROM employees WHERE employee_id = 104;',
        expectedOutputSummary: 'Demonstrates rolling back a salary update inside a transaction so Ananya Sharma remains at her original 82,000 salary.',
        commonMistakes: [
            'Leaving a transaction open after an error without issuing ROLLBACK.'
        ]
    },
    {
        id: 'advanced_sql',
        order: 14,
        title: 'Advanced SQL',
        difficulty: 'Advanced',
        estimatedMinutes: 28,
        databaseId: 'company',
        introduction: 'Modern analytical SQL relies on Common Table Expressions (CTEs), Window Functions (ROW_NUMBER, RANK, DENSE_RANK, LAG, LEAD), CASE expressions, and Set Operations (UNION).',
        concepts: [
            {
                heading: 'Window Functions vs GROUP BY',
                body: 'Unlike GROUP BY, window functions compute rankings or running totals across a partition while keeping every individual detail row intact.'
            },
            {
                heading: 'Readable Queries with CTEs (WITH)',
                body: 'CTEs break complex multi-step analytics into named, readable stages.'
            }
        ],
        syntaxExamples: [
            {
                title: 'Top Earner per Department with CTE & DENSE_RANK',
                sql: 'WITH ranked AS (\n  SELECT employee_name, department_id, salary,\n         DENSE_RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS dept_rank\n  FROM employees\n  WHERE department_id IS NOT NULL\n)\nSELECT employee_name, department_id, salary, dept_rank\nFROM ranked\nWHERE dept_rank <= 2\nORDER BY department_id, dept_rank;'
            }
        ],
        interactiveQuery: 'SELECT employee_name, department_id, salary,\n       DENSE_RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS salary_rank\nFROM employees\nWHERE department_id IS NOT NULL\nORDER BY department_id, salary_rank;',
        expectedOutputSummary: 'Ranks every employee within their department by salary descending without collapsing rows.',
        commonMistakes: [
            'Trying to filter a window function directly in WHERE (wrap the window query inside a CTE or subquery first).'
        ]
    }
];

const { buildExtendedSqlExercises } = require('./sqlLabQuestionBankBuilder');

const CORE_SQL_PRACTICE_EXERCISES = [
    // 1. SQL Fundamentals & SELECT/FROM
    {
        id: 'ex-01-all-departments',
        title: 'List All Corporate Departments',
        topic: 'sql_fundamentals',
        difficulty: 'Beginner',
        databaseId: 'company',
        relevantTables: ['departments'],
        description: 'Retrieve the department_id, department_name, and location of every department ordered by department_id ascending.',
        starterSql: 'SELECT department_id, department_name, location\nFROM departments\nORDER BY department_id;',
        solutionSql: 'SELECT department_id, department_name, location FROM departments ORDER BY department_id ASC;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Select the exact three columns from departments.', 'Add ORDER BY department_id ASC.'],
        explanation: 'Basic projection with explicit column names and deterministic ordering.'
    },
    {
        id: 'ex-02-distinct-cities',
        title: 'Unique Department Office Locations',
        topic: 'select_from',
        difficulty: 'Beginner',
        databaseId: 'company',
        relevantTables: ['departments'],
        description: 'Return all unique office locations from the departments table, sorted alphabetically.',
        starterSql: '-- Return distinct locations ordered alphabetically\nSELECT ',
        solutionSql: 'SELECT DISTINCT location FROM departments ORDER BY location ASC;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Use SELECT DISTINCT location.', 'Sort alphabetically with ORDER BY location ASC.'],
        explanation: 'DISTINCT collapses duplicate Bengaluru rows into a single entry.'
    },
    {
        id: 'ex-03-annual-bonus-alias',
        title: 'Monthly Salary Projection',
        topic: 'select_from',
        difficulty: 'Beginner',
        databaseId: 'company',
        relevantTables: ['employees'],
        description: 'Show employee_name and monthly_salary (computed as ROUND(salary / 12, 2)) for all active employees, ordered by employee_id.',
        starterSql: '-- Compute monthly_salary for active employees\nSELECT ',
        solutionSql: "SELECT employee_name, ROUND(salary / 12, 2) AS monthly_salary FROM employees WHERE status = 'active' ORDER BY employee_id;",
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Use ROUND(salary / 12, 2) AS monthly_salary.', "Filter with WHERE status = 'active'."],
        explanation: 'Demonstrates arithmetic expressions, ROUND(), and column aliasing.'
    },
    // 2. WHERE & Filtering
    {
        id: 'ex-04-engineering-high-earners',
        title: 'High-Earning Engineering Staff',
        topic: 'where_filtering',
        difficulty: 'Beginner',
        databaseId: 'company',
        relevantTables: ['employees'],
        description: 'Find the employee_name and salary of employees in department_id = 1 earning strictly more than 95000, ordered by salary descending.',
        starterSql: 'SELECT employee_name, salary\nFROM employees\nWHERE ',
        solutionSql: 'SELECT employee_name, salary FROM employees WHERE department_id = 1 AND salary > 95000 ORDER BY salary DESC;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Combine two conditions using AND.', 'Use salary > 95000 and ORDER BY salary DESC.'],
        explanation: 'Filters rows using compound predicates before projecting and sorting.'
    },
    {
        id: 'ex-05-null-managers',
        title: 'Identify Department Heads (No Manager)',
        topic: 'where_filtering',
        difficulty: 'Beginner',
        databaseId: 'company',
        relevantTables: ['employees'],
        description: 'Retrieve employee_name and role_title for employees whose manager_id is NULL, sorted by employee_name ascending.',
        starterSql: 'SELECT employee_name, role_title\nFROM employees\nWHERE ',
        solutionSql: 'SELECT employee_name, role_title FROM employees WHERE manager_id IS NULL ORDER BY employee_name ASC;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Remember: never use = NULL in SQL.', 'Use WHERE manager_id IS NULL.'],
        explanation: 'IS NULL accurately tests missing values under SQL three-valued logic.'
    },
    {
        id: 'ex-06-unreturned-books',
        title: 'Currently Borrowed Library Books',
        topic: 'where_filtering',
        difficulty: 'Beginner',
        databaseId: 'library',
        relevantTables: ['loans'],
        description: 'Return loan_id, book_id, member_id, and due_date for all loans that have not been returned yet (return_date is NULL), ordered by due_date ascending.',
        starterSql: 'SELECT loan_id, book_id, member_id, due_date\nFROM loans\nWHERE ',
        solutionSql: 'SELECT loan_id, book_id, member_id, due_date FROM loans WHERE return_date IS NULL ORDER BY due_date ASC;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Active loans have return_date IS NULL.'],
        explanation: 'Filtering NULL dates is a classic real-world operational query.'
    },
    // 3. Sorting & Limiting
    {
        id: 'ex-07-top-3-salaries',
        title: 'Top 3 Highest-Paid Employees',
        topic: 'sorting_limiting',
        difficulty: 'Beginner',
        databaseId: 'company',
        relevantTables: ['employees'],
        description: 'Return employee_name, role_title, and salary for the top 3 highest-paid employees in the company.',
        starterSql: 'SELECT employee_name, role_title, salary\nFROM employees\n',
        solutionSql: 'SELECT employee_name, role_title, salary FROM employees ORDER BY salary DESC LIMIT 3;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Sort by salary DESC.', 'Apply LIMIT 3.'],
        explanation: 'ORDER BY runs before LIMIT to guarantee deterministic top-N selection.'
    },
    {
        id: 'ex-08-top-cgpa-students',
        title: 'Top 5 Merit Students in College',
        topic: 'sorting_limiting',
        difficulty: 'Beginner',
        databaseId: 'college',
        relevantTables: ['students'],
        description: 'Find the usn, student_name, and cgpa of the top 5 students ordered by cgpa descending, breaking ties by usn ascending.',
        starterSql: 'SELECT usn, student_name, cgpa\nFROM students\n',
        solutionSql: 'SELECT usn, student_name, cgpa FROM students ORDER BY cgpa DESC, usn ASC LIMIT 5;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Use ORDER BY cgpa DESC, usn ASC LIMIT 5.'],
        explanation: 'Multi-column ORDER BY prevents arbitrary tie ordering.'
    },
    // 4. Aggregate Functions
    {
        id: 'ex-09-payroll-summary',
        title: 'Active Employee Payroll Summary',
        topic: 'aggregate_functions',
        difficulty: 'Beginner',
        databaseId: 'company',
        relevantTables: ['employees'],
        description: "Compute active_count (COUNT(*)), total_payroll (SUM(salary)), and avg_salary (ROUND(AVG(salary), 2)) for employees with status = 'active'.",
        starterSql: 'SELECT \nFROM employees\nWHERE ',
        solutionSql: "SELECT COUNT(*) AS active_count, SUM(salary) AS total_payroll, ROUND(AVG(salary), 2) AS avg_salary FROM employees WHERE status = 'active';",
        checkColumnNames: true,
        orderMatters: false,
        hints: ["Filter status = 'active' in WHERE.", 'Alias columns as active_count, total_payroll, avg_salary.'],
        explanation: 'WHERE narrows the rows first; aggregate functions summarize the filtered slice.'
    },
    {
        id: 'ex-10-delivered-revenue',
        title: 'Total Delivered E-commerce Revenue',
        topic: 'aggregate_functions',
        difficulty: 'Beginner',
        databaseId: 'ecommerce',
        relevantTables: ['orders'],
        description: "Calculate delivered_orders (COUNT(*)) and total_revenue (SUM(total_amount)) for orders where status = 'delivered'.",
        starterSql: 'SELECT \nFROM orders\nWHERE ',
        solutionSql: "SELECT COUNT(*) AS delivered_orders, SUM(total_amount) AS total_revenue FROM orders WHERE status = 'delivered';",
        checkColumnNames: true,
        orderMatters: false,
        hints: ["Use WHERE status = 'delivered'.", 'Use COUNT(*) AS delivered_orders and SUM(total_amount) AS total_revenue.'],
        explanation: 'Excludes cancelled, pending, and in-transit orders when reporting realized revenue.'
    },
    // 5. GROUP BY & HAVING
    {
        id: 'ex-11-dept-headcount',
        title: 'Department Headcount and Average Salary',
        topic: 'group_by_having',
        difficulty: 'Intermediate',
        databaseId: 'company',
        relevantTables: ['employees'],
        description: 'For each non-null department_id, return department_id, employee_count, and ROUND(AVG(salary), 2) AS avg_salary, ordered by avg_salary descending.',
        starterSql: 'SELECT department_id, COUNT(*) AS employee_count, ROUND(AVG(salary), 2) AS avg_salary\nFROM employees\n',
        solutionSql: 'SELECT department_id, COUNT(*) AS employee_count, ROUND(AVG(salary), 2) AS avg_salary FROM employees WHERE department_id IS NOT NULL GROUP BY department_id ORDER BY avg_salary DESC;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Filter out NULL department_id in WHERE.', 'Group by department_id and sort by avg_salary DESC.'],
        explanation: 'GROUP BY creates one bucket per department before aggregating.'
    },
    {
        id: 'ex-12-large-departments-having',
        title: 'Departments With 3+ Employees and High Avg Pay',
        topic: 'group_by_having',
        difficulty: 'Intermediate',
        databaseId: 'company',
        relevantTables: ['employees'],
        description: 'Return department_id and headcount for departments having at least 3 employees AND an average salary above 95000, ordered by department_id.',
        starterSql: 'SELECT department_id, COUNT(*) AS headcount\nFROM employees\nWHERE department_id IS NOT NULL\nGROUP BY department_id\n',
        solutionSql: 'SELECT department_id, COUNT(*) AS headcount FROM employees WHERE department_id IS NOT NULL GROUP BY department_id HAVING COUNT(*) >= 3 AND AVG(salary) > 95000 ORDER BY department_id;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Add HAVING COUNT(*) >= 3 AND AVG(salary) > 95000.'],
        explanation: 'HAVING applies post-aggregation conditions on each department bucket.'
    },
    {
        id: 'ex-13-payment-method-stats',
        title: 'Revenue by Payment Method',
        topic: 'group_by_having',
        difficulty: 'Intermediate',
        databaseId: 'ecommerce',
        relevantTables: ['orders'],
        description: "For delivered orders only, group by payment_method and return payment_method, order_count, and total_revenue (SUM(total_amount)), ordered by total_revenue descending.",
        starterSql: "SELECT payment_method, COUNT(*) AS order_count, SUM(total_amount) AS total_revenue\nFROM orders\nWHERE status = 'delivered'\n",
        solutionSql: "SELECT payment_method, COUNT(*) AS order_count, SUM(total_amount) AS total_revenue FROM orders WHERE status = 'delivered' GROUP BY payment_method ORDER BY total_revenue DESC;",
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Group by payment_method and order by total_revenue DESC.'],
        explanation: 'Standard FinTech/E-commerce payment mix breakdown.'
    },
    // 6. Joins
    {
        id: 'ex-14-inner-join-emp-dept',
        title: 'Employees With Department Names (INNER JOIN)',
        topic: 'joins',
        difficulty: 'Beginner',
        databaseId: 'company',
        relevantTables: ['employees', 'departments'],
        description: 'Return employee_name, department_name, and location for employees assigned to a valid department, ordered by employee_name ascending.',
        starterSql: 'SELECT e.employee_name, d.department_name, d.location\nFROM employees e\nJOIN departments d ON ',
        solutionSql: 'SELECT e.employee_name, d.department_name, d.location FROM employees e INNER JOIN departments d ON e.department_id = d.department_id ORDER BY e.employee_name ASC;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Match e.department_id = d.department_id using INNER JOIN.'],
        explanation: 'INNER JOIN excludes Tanvi Kulkarni (NULL department_id) and Security (no employees yet).'
    },
    {
        id: 'ex-15-left-join-all-employees',
        title: 'All Employees Including Unassigned Consultants (LEFT JOIN)',
        topic: 'joins',
        difficulty: 'Intermediate',
        databaseId: 'company',
        relevantTables: ['employees', 'departments'],
        description: 'Return employee_name and department_name for EVERY employee (even if they have no department), ordered by employee_id ascending.',
        starterSql: 'SELECT e.employee_name, d.department_name\nFROM employees e\nLEFT JOIN departments d ON ',
        solutionSql: 'SELECT e.employee_name, d.department_name FROM employees e LEFT JOIN departments d ON e.department_id = d.department_id ORDER BY e.employee_id ASC;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Use LEFT JOIN so employees with NULL department_id are preserved.'],
        explanation: 'LEFT JOIN retains all 18 rows from employees, outputting NULL for Tanvi Kulkarni.'
    },
    {
        id: 'ex-16-departments-without-employees',
        title: 'Find Empty Departments (Anti-Join)',
        topic: 'joins',
        difficulty: 'Intermediate',
        databaseId: 'company',
        relevantTables: ['departments', 'employees'],
        description: 'List department_id and department_name of departments that currently have zero employees assigned.',
        starterSql: 'SELECT d.department_id, d.department_name\nFROM departments d\nLEFT JOIN employees e ON ',
        solutionSql: 'SELECT d.department_id, d.department_name FROM departments d LEFT JOIN employees e ON d.department_id = e.department_id WHERE e.employee_id IS NULL ORDER BY d.department_id;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Start FROM departments d LEFT JOIN employees e.', 'Filter WHERE e.employee_id IS NULL.'],
        explanation: 'The LEFT JOIN + IS NULL pattern cleanly finds unmatched parent records.'
    },
    {
        id: 'ex-17-self-join-managers',
        title: 'Employee and Manager Directory (SELF JOIN)',
        topic: 'joins',
        difficulty: 'Intermediate',
        databaseId: 'company',
        relevantTables: ['employees'],
        description: 'Return employee_name AS employee and m.employee_name AS manager for all employees who report to a manager, ordered by employee ascending.',
        starterSql: 'SELECT e.employee_name AS employee, m.employee_name AS manager\nFROM employees e\nJOIN employees m ON ',
        solutionSql: 'SELECT e.employee_name AS employee, m.employee_name AS manager FROM employees e INNER JOIN employees m ON e.manager_id = m.employee_id ORDER BY e.employee_name ASC;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Join employees e to employees m ON e.manager_id = m.employee_id.'],
        explanation: 'SELF JOIN resolves hierarchical parent-child references inside a single table.'
    },
    {
        id: 'ex-18-hospital-doctor-revenue',
        title: 'Completed Consultation Revenue per Doctor',
        topic: 'joins',
        difficulty: 'Intermediate',
        databaseId: 'hospital',
        relevantTables: ['doctors', 'appointments'],
        description: "Return doctor_name, specialization, and SUM(a.fee_paid) AS total_fees for doctors with completed appointments, ordered by total_fees descending, then doctor_name ascending.",
        starterSql: 'SELECT d.doctor_name, d.specialization, SUM(a.fee_paid) AS total_fees\nFROM doctors d\nJOIN appointments a ON ',
        solutionSql: "SELECT d.doctor_name, d.specialization, SUM(a.fee_paid) AS total_fees FROM doctors d INNER JOIN appointments a ON d.doctor_id = a.doctor_id WHERE a.status = 'completed' GROUP BY d.doctor_id, d.doctor_name, d.specialization ORDER BY total_fees DESC, d.doctor_name ASC;",
        checkColumnNames: true,
        orderMatters: true,
        hints: ["Filter a.status = 'completed'.", 'Group by doctor_id, doctor_name, specialization.'],
        explanation: 'Combines INNER JOIN, row filtering, and grouped revenue totals.'
    },
    {
        id: 'ex-19-library-overdue-borrowers',
        title: 'Books Currently Checked Out With Member Names',
        topic: 'joins',
        difficulty: 'Intermediate',
        databaseId: 'library',
        relevantTables: ['loans', 'books', 'members'],
        description: 'Return title, member_name, and due_date for all currently unreturned loans (return_date IS NULL), ordered by due_date ascending.',
        starterSql: 'SELECT b.title, m.member_name, l.due_date\nFROM loans l\n',
        solutionSql: 'SELECT b.title, m.member_name, l.due_date FROM loans l JOIN books b ON l.book_id = b.book_id JOIN members m ON l.member_id = m.member_id WHERE l.return_date IS NULL ORDER BY l.due_date ASC;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Join loans with books and members.', 'Filter l.return_date IS NULL.'],
        explanation: 'Multi-table 3-way join resolving foreign keys into human-readable names.'
    },
    // 7. Subqueries
    {
        id: 'ex-20-above-avg-salary',
        title: 'Employees Earning Above Company Average',
        topic: 'subqueries',
        difficulty: 'Intermediate',
        databaseId: 'company',
        relevantTables: ['employees'],
        description: 'Return employee_name and salary for employees earning strictly more than the overall company average salary, ordered by salary descending.',
        starterSql: 'SELECT employee_name, salary\nFROM employees\nWHERE salary > (\n  SELECT \n)\nORDER BY salary DESC;',
        solutionSql: 'SELECT employee_name, salary FROM employees WHERE salary > (SELECT AVG(salary) FROM employees) ORDER BY salary DESC;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Compute (SELECT AVG(salary) FROM employees) inside WHERE.'],
        explanation: 'Scalar subquery evaluates once and feeds its value into the outer WHERE predicate.'
    },
    {
        id: 'ex-21-customers-no-orders',
        title: 'Registered Customers With Zero Orders',
        topic: 'subqueries',
        difficulty: 'Intermediate',
        databaseId: 'ecommerce',
        relevantTables: ['customers', 'orders'],
        description: 'Find customer_id, full_name, and city of customers who have never placed an order, ordered by customer_id ascending.',
        starterSql: 'SELECT c.customer_id, c.full_name, c.city\nFROM customers c\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders o WHERE \n)\nORDER BY c.customer_id;',
        solutionSql: 'SELECT c.customer_id, c.full_name, c.city FROM customers c WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id) ORDER BY c.customer_id ASC;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Use NOT EXISTS matching o.customer_id = c.customer_id.'],
        explanation: 'NOT EXISTS is NULL-safe and short-circuits efficiently.'
    },
    {
        id: 'ex-22-above-dept-avg',
        title: 'Employees Earning Above Their Own Department Average',
        topic: 'subqueries',
        difficulty: 'Advanced',
        databaseId: 'company',
        relevantTables: ['employees'],
        description: 'Using a correlated subquery (or CTE), find employee_name, department_id, and salary of employees earning strictly more than the average salary of their own department, ordered by department_id, salary DESC.',
        starterSql: 'SELECT e.employee_name, e.department_id, e.salary\nFROM employees e\nWHERE e.salary > (\n  SELECT AVG(e2.salary) FROM employees e2 WHERE \n)\nORDER BY e.department_id, e.salary DESC;',
        solutionSql: 'SELECT e.employee_name, e.department_id, e.salary FROM employees e WHERE e.salary > (SELECT AVG(e2.salary) FROM employees e2 WHERE e2.department_id = e.department_id) ORDER BY e.department_id ASC, e.salary DESC;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Correlate on e2.department_id = e.department_id.'],
        explanation: 'Compares each employee against their department peers rather than the company mean.'
    },
    // 8. Constraints, DDL/DML, Views, Indexes, Transactions
    {
        id: 'ex-23-schema-constraints-check',
        title: 'Audit Foreign Keys in Banking Schema',
        topic: 'constraints',
        difficulty: 'Intermediate',
        databaseId: 'banking',
        relevantTables: ['accounts', 'transactions'],
        description: "Query information_schema.table_constraints to list table_name and constraint_name for all FOREIGN KEY constraints in schema 'public', ordered by table_name, constraint_name.",
        starterSql: "SELECT table_name, constraint_name\nFROM information_schema.table_constraints\nWHERE table_schema = 'public' AND constraint_type = 'FOREIGN KEY'\nORDER BY table_name, constraint_name;",
        solutionSql: "SELECT table_name, constraint_name FROM information_schema.table_constraints WHERE table_schema = 'public' AND constraint_type = 'FOREIGN KEY' ORDER BY table_name, constraint_name;",
        checkColumnNames: true,
        orderMatters: true,
        hints: ["Filter table_schema = 'public' AND constraint_type = 'FOREIGN KEY'."],
        explanation: 'PostgreSQL exposes live schema metadata via information_schema views.'
    },
    {
        id: 'ex-24-dml-insert-select',
        title: 'Insert a New Product and Verify Inventory',
        topic: 'ddl_dml',
        difficulty: 'Intermediate',
        databaseId: 'ecommerce',
        relevantTables: ['products'],
        description: "Insert a new product (product_id=111, product_name='4K Capture Card', category='Electronics', unit_price=8999, stock_qty=20) and then SELECT product_id, product_name, unit_price FROM products WHERE product_id = 111.",
        starterSql: "INSERT INTO products (product_id, product_name, category, unit_price, stock_qty)\nVALUES (111, '4K Capture Card', 'Electronics', 8999, 20);\n\nSELECT product_id, product_name, unit_price FROM products WHERE product_id = 111;",
        solutionSql: "INSERT INTO products (product_id, product_name, category, unit_price, stock_qty) VALUES (111, '4K Capture Card', 'Electronics', 8999, 20); SELECT product_id, product_name, unit_price FROM products WHERE product_id = 111;",
        checkColumnNames: true,
        orderMatters: false,
        hints: ['Write an INSERT statement followed by a SELECT statement separated by a semicolon.'],
        explanation: 'DML statements execute safely inside an isolated sandbox database.'
    },
    {
        id: 'ex-25-create-view-high-value',
        title: 'Create a High-Balance Accounts View',
        topic: 'views',
        difficulty: 'Intermediate',
        databaseId: 'banking',
        relevantTables: ['accounts', 'customers'],
        description: "Create a view v_vip_accounts containing account_number, customer_name, and balance for active accounts with balance >= 300000, then SELECT * FROM v_vip_accounts ORDER BY balance DESC.",
        starterSql: "CREATE OR REPLACE VIEW v_vip_accounts AS\nSELECT a.account_number, c.customer_name, a.balance\nFROM accounts a\nJOIN customers c ON a.customer_id = c.customer_id\nWHERE a.status = 'active' AND a.balance >= 300000;\n\nSELECT * FROM v_vip_accounts ORDER BY balance DESC;",
        solutionSql: "CREATE OR REPLACE VIEW v_vip_accounts AS SELECT a.account_number, c.customer_name, a.balance FROM accounts a JOIN customers c ON a.customer_id = c.customer_id WHERE a.status = 'active' AND a.balance >= 300000; SELECT * FROM v_vip_accounts ORDER BY balance DESC;",
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Define the view with CREATE OR REPLACE VIEW, then query it ordered by balance DESC.'],
        explanation: 'Views encapsulate reusable joins and business filters cleanly.'
    },
    // 9. Advanced SQL (Window Functions, CTEs, Set Operations)
    {
        id: 'ex-26-window-dept-rank',
        title: 'Top Earner Per Department (Window Function)',
        topic: 'advanced_sql',
        difficulty: 'Advanced',
        databaseId: 'company',
        relevantTables: ['employees', 'departments'],
        description: 'Using a CTE and DENSE_RANK() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC), return department_name, employee_name, and salary for the #1 highest-paid employee in each department, ordered by salary DESC.',
        starterSql: 'WITH ranked AS (\n  SELECT d.department_name, e.employee_name, e.salary,\n         DENSE_RANK() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS rnk\n  FROM employees e\n  JOIN departments d ON e.department_id = d.department_id\n)\nSELECT department_name, employee_name, salary\nFROM ranked\nWHERE rnk = 1\nORDER BY salary DESC;',
        solutionSql: 'WITH ranked AS (SELECT d.department_name, e.employee_name, e.salary, DENSE_RANK() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS rnk FROM employees e JOIN departments d ON e.department_id = d.department_id) SELECT department_name, employee_name, salary FROM ranked WHERE rnk = 1 ORDER BY salary DESC;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Partition by department_id and filter rnk = 1 in the outer SELECT.'],
        explanation: 'Top-N-per-group is one of the most frequently asked SQL interview patterns.'
    },
    {
        id: 'ex-27-banking-net-flow',
        title: 'Net Transaction Flow per Account (CASE + GROUP BY)',
        topic: 'advanced_sql',
        difficulty: 'Advanced',
        databaseId: 'banking',
        relevantTables: ['accounts', 'transactions'],
        description: "For each account that has transactions, compute account_number, total_credits (SUM of amount where txn_type='credit', else 0), and total_debits (SUM of amount where txn_type='debit', else 0), ordered by account_number ascending.",
        starterSql: "SELECT a.account_number,\n       SUM(CASE WHEN t.txn_type = 'credit' THEN t.amount ELSE 0 END) AS total_credits,\n       SUM(CASE WHEN t.txn_type = 'debit' THEN t.amount ELSE 0 END) AS total_debits\nFROM accounts a\nJOIN transactions t ON a.account_id = t.account_id\nGROUP BY a.account_number\nORDER BY a.account_number;",
        solutionSql: "SELECT a.account_number, SUM(CASE WHEN t.txn_type = 'credit' THEN t.amount ELSE 0 END) AS total_credits, SUM(CASE WHEN t.txn_type = 'debit' THEN t.amount ELSE 0 END) AS total_debits FROM accounts a JOIN transactions t ON a.account_id = t.account_id GROUP BY a.account_number ORDER BY a.account_number ASC;",
        checkColumnNames: true,
        orderMatters: true,
        hints: ['Use conditional aggregation: SUM(CASE WHEN ... THEN amount ELSE 0 END).'],
        explanation: 'Conditional aggregation pivots credit and debit flows into side-by-side ledger columns.'
    },
    {
        id: 'ex-28-union-cities',
        title: 'Unified Directory of Customer & Branch Cities (UNION)',
        topic: 'advanced_sql',
        difficulty: 'Intermediate',
        databaseId: 'banking',
        relevantTables: ['branches', 'customers'],
        description: 'Use UNION to return all unique city names that appear in EITHER branches or customers, sorted alphabetically by city.',
        starterSql: 'SELECT city FROM branches\nUNION\nSELECT city FROM customers\nORDER BY city;',
        solutionSql: 'SELECT city FROM branches UNION SELECT city FROM customers ORDER BY city ASC;',
        checkColumnNames: true,
        orderMatters: true,
        hints: ['UNION automatically deduplicates combined result sets.'],
        explanation: 'Set operations merge rows vertically from compatible projections.'
    }
];

const SQL_PRACTICE_EXERCISES = buildExtendedSqlExercises(CORE_SQL_PRACTICE_EXERCISES);

const getExerciseById = (id) => SQL_PRACTICE_EXERCISES.find((e) => e.id === id) || null;

module.exports = {
    SQL_MODULES,
    SQL_PRACTICE_EXERCISES,
    getExerciseById
};
