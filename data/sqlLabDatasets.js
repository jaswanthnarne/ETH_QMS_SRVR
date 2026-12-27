// Versioned, realistic PostgreSQL sample databases for SQL Lab
// Used identically by browser PGlite (isolated per-student IndexedDB)
// and server-side PGlite (isolated ephemeral grading sandbox).

const SQL_LAB_DATASETS = [
    {
        id: 'company',
        name: 'Company Database',
        version: '1.0.0',
        isDefault: true,
        difficulty: 'Beginner',
        summary: 'Corporate HR, departments, employee hierarchy, project allocations, and salary review history.',
        tables: ['departments', 'employees', 'projects', 'salaries'],
        seedSql: `
CREATE TABLE departments (
    department_id INTEGER PRIMARY KEY,
    department_name VARCHAR(80) NOT NULL UNIQUE,
    location VARCHAR(80) NOT NULL,
    budget_code VARCHAR(20) NOT NULL
);

CREATE TABLE employees (
    employee_id INTEGER PRIMARY KEY,
    employee_name VARCHAR(100) NOT NULL,
    department_id INTEGER REFERENCES departments(department_id),
    role_title VARCHAR(80) NOT NULL,
    salary NUMERIC(10, 2) NOT NULL CHECK (salary > 0),
    joining_date DATE NOT NULL,
    manager_id INTEGER REFERENCES employees(employee_id),
    email VARCHAR(120) UNIQUE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active'
);

CREATE TABLE projects (
    project_id INTEGER PRIMARY KEY,
    project_name VARCHAR(120) NOT NULL,
    employee_id INTEGER REFERENCES employees(employee_id),
    department_id INTEGER REFERENCES departments(department_id),
    budget NUMERIC(12, 2) NOT NULL CHECK (budget >= 0),
    status VARCHAR(30) NOT NULL,
    start_date DATE NOT NULL
);

CREATE TABLE salaries (
    salary_id INTEGER PRIMARY KEY,
    employee_id INTEGER NOT NULL REFERENCES employees(employee_id),
    bonus NUMERIC(10, 2) NOT NULL DEFAULT 0,
    effective_date DATE NOT NULL,
    review_grade VARCHAR(10) NOT NULL
);

INSERT INTO departments (department_id, department_name, location, budget_code) VALUES
(1, 'Engineering', 'Bengaluru', 'ENG-01'),
(2, 'Data Science', 'Hyderabad', 'DSC-02'),
(3, 'Product', 'Bengaluru', 'PRD-03'),
(4, 'Finance', 'Mumbai', 'FIN-04'),
(5, 'Human Resources', 'Pune', 'HRM-05'),
(6, 'Security', 'Chennai', 'SEC-06');

INSERT INTO employees (employee_id, employee_name, department_id, role_title, salary, joining_date, manager_id, email, status) VALUES
(101, 'Aarav Kulkarni', 1, 'VP Engineering', 165000, '2020-03-15', NULL, 'aarav.k@company.in', 'active'),
(102, 'Meera Nair', 1, 'Staff Backend Engineer', 128000, '2021-06-01', 101, 'meera.n@company.in', 'active'),
(103, 'Rohan Deshmukh', 1, 'Senior Frontend Engineer', 108000, '2022-01-10', 102, 'rohan.d@company.in', 'active'),
(104, 'Ananya Sharma', 1, 'Software Engineer', 82000, '2023-07-18', 102, 'ananya.s@company.in', 'active'),
(105, 'Karthik Reddy', 1, 'DevOps Engineer', 96000, '2022-09-05', 101, 'karthik.r@company.in', 'active'),
(106, 'Divya Iyer', 2, 'Lead Data Scientist', 142000, '2020-11-12', NULL, 'divya.i@company.in', 'active'),
(107, 'Vikram Joshi', 2, 'ML Engineer', 115000, '2021-08-22', 106, 'vikram.j@company.in', 'active'),
(108, 'Sneha Verma', 2, 'Data Analyst', 74000, '2023-02-14', 106, 'sneha.v@company.in', 'active'),
(109, 'Siddharth Rao', 2, 'Data Engineer', 98000, '2022-05-30', 106, 'siddharth.r@company.in', 'active'),
(110, 'Priya Menon', 3, 'Director of Product', 152000, '2020-07-01', NULL, 'priya.m@company.in', 'active'),
(111, 'Nikhil Bhat', 3, 'Product Manager', 112000, '2022-04-11', 110, 'nikhil.b@company.in', 'active'),
(112, 'Kavya Shetty', 3, 'UX Designer', 88000, '2023-01-09', 110, 'kavya.s@company.in', 'active'),
(113, 'Arjun Malhotra', 4, 'Finance Controller', 134000, '2021-02-01', NULL, 'arjun.m@company.in', 'active'),
(114, 'Pooja Kapoor', 4, 'Financial Analyst', 78000, '2023-04-03', 113, 'pooja.k@company.in', 'active'),
(115, 'Ritu Banerjee', 5, 'HR Manager', 92000, '2021-10-19', NULL, 'ritu.b@company.in', 'active'),
(116, 'Harsh Patel', 5, 'Talent Specialist', 64000, '2024-01-15', 115, 'harsh.p@company.in', 'active'),
(117, 'Deepak Gowda', 1, 'QA Automation Engineer', 76000, '2023-11-01', 102, 'deepak.g@company.in', 'on_leave'),
(118, 'Tanvi Kulkarni', NULL, 'Visiting Consultant', 90000, '2024-06-01', 101, 'tanvi.k@company.in', 'active');

INSERT INTO projects (project_id, project_name, employee_id, department_id, budget, status, start_date) VALUES
(201, 'Core Payment Ledger', 102, 1, 850000, 'active', '2024-01-15'),
(202, 'Student Portal Redesign', 103, 1, 420000, 'active', '2024-03-01'),
(203, 'Kubernetes Cost Optimizer', 105, 1, 310000, 'completed', '2023-09-10'),
(204, 'Fraud Risk Scoring v2', 107, 2, 720000, 'active', '2024-02-20'),
(205, 'Cohort Retention Forecast', 108, 2, 260000, 'active', '2024-05-05'),
(206, 'Lakehouse Migration', 109, 2, 640000, 'completed', '2023-11-01'),
(207, 'Campus ERP Launch', 111, 3, 530000, 'active', '2024-01-25'),
(208, 'Accessibility Audit', 112, 3, 180000, 'completed', '2024-04-12'),
(209, 'Automated Tax Reconciliation', 114, 4, 290000, 'active', '2024-06-10'),
(210, 'Campus Hiring Automation', 115, 5, 210000, 'planned', '2024-08-01'),
(211, 'Zero-Trust IAM Rollout', NULL, 6, 490000, 'planned', '2024-09-01'),
(212, 'API Gateway Upgrade', 104, 1, 375000, 'active', '2024-07-01');

INSERT INTO salaries (salary_id, employee_id, bonus, effective_date, review_grade) VALUES
(301, 101, 25000, '2024-04-01', 'A+'),
(302, 102, 18000, '2024-04-01', 'A+'),
(303, 103, 12000, '2024-04-01', 'A'),
(304, 104, 8500, '2024-04-01', 'A'),
(305, 105, 11000, '2024-04-01', 'A'),
(306, 106, 22000, '2024-04-01', 'A+'),
(307, 107, 15000, '2024-04-01', 'A'),
(308, 108, 7000, '2024-04-01', 'B+'),
(309, 109, 10500, '2024-04-01', 'A'),
(310, 110, 21000, '2024-04-01', 'A+'),
(311, 111, 13000, '2024-04-01', 'A'),
(312, 112, 9000, '2024-04-01', 'B+'),
(313, 113, 17500, '2024-04-01', 'A'),
(314, 114, 7500, '2024-04-01', 'B+'),
(315, 115, 9500, '2024-04-01', 'A'),
(316, 116, 5000, '2024-04-01', 'B'),
(317, 102, 14000, '2023-04-01', 'A'),
(318, 106, 19000, '2023-04-01', 'A+'),
(319, 107, 11500, '2023-04-01', 'B+'),
(320, 103, 9500, '2023-04-01', 'B+');
`
    },
    {
        id: 'college',
        name: 'College Management Database',
        version: '1.0.0',
        isDefault: false,
        difficulty: 'Beginner',
        summary: 'Academic departments, student profiles, courses, enrollments, grades, and CGPA tracking.',
        tables: ['departments', 'students', 'courses', 'enrollments'],
        seedSql: `
CREATE TABLE departments (
    dept_id INTEGER PRIMARY KEY,
    dept_name VARCHAR(80) NOT NULL UNIQUE,
    hod_name VARCHAR(100) NOT NULL,
    building VARCHAR(40) NOT NULL
);

CREATE TABLE students (
    student_id INTEGER PRIMARY KEY,
    usn VARCHAR(20) NOT NULL UNIQUE,
    student_name VARCHAR(100) NOT NULL,
    dept_id INTEGER REFERENCES departments(dept_id),
    semester INTEGER NOT NULL CHECK (semester BETWEEN 1 AND 8),
    cgpa NUMERIC(3, 2) NOT NULL CHECK (cgpa BETWEEN 0 AND 10),
    admission_year INTEGER NOT NULL,
    city VARCHAR(60) NOT NULL
);

CREATE TABLE courses (
    course_id INTEGER PRIMARY KEY,
    course_code VARCHAR(20) NOT NULL UNIQUE,
    course_name VARCHAR(120) NOT NULL,
    dept_id INTEGER REFERENCES departments(dept_id),
    credits INTEGER NOT NULL CHECK (credits BETWEEN 1 AND 6)
);

CREATE TABLE enrollments (
    enrollment_id INTEGER PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(student_id),
    course_id INTEGER NOT NULL REFERENCES courses(course_id),
    score INTEGER CHECK (score BETWEEN 0 AND 100),
    grade VARCHAR(5),
    enrolled_on DATE NOT NULL
);

INSERT INTO departments (dept_id, dept_name, hod_name, building) VALUES
(1, 'Computer Science', 'Dr. Srinivas Murthy', 'Block A'),
(2, 'Electronics & Comm', 'Dr. Padma Lakshmi', 'Block B'),
(3, 'Information Science', 'Dr. Rajeshwari Rao', 'Block A'),
(4, 'Mechanical', 'Dr. Mahesh Hegde', 'Block C');

INSERT INTO students (student_id, usn, student_name, dept_id, semester, cgpa, admission_year, city) VALUES
(1, '1DS22CS001', 'Aditi Kulkarni', 1, 6, 9.15, 2022, 'Bengaluru'),
(2, '1DS22CS002', 'Varun Shetty', 1, 6, 8.40, 2022, 'Mangaluru'),
(3, '1DS22CS003', 'Neha Reddy', 1, 6, 7.85, 2022, 'Hyderabad'),
(4, '1DS22CS004', 'Kiran Gowda', 1, 6, 6.90, 2022, 'Mysuru'),
(5, '1DS23CS010', 'Riya Deshpande', 1, 4, 8.95, 2023, 'Pune'),
(6, '1DS22EC001', 'Pranav Nair', 2, 6, 8.10, 2022, 'Kochi'),
(7, '1DS22EC002', 'Shreya Bhat', 2, 6, 8.75, 2022, 'Udupi'),
(8, '1DS23EC005', 'Manoj Kumar', 2, 4, 7.20, 2023, 'Bengaluru'),
(9, '1DS22IS001', 'Ishaan Verma', 3, 6, 9.05, 2022, 'Jaipur'),
(10, '1DS22IS002', 'Anjali Menon', 3, 6, 8.60, 2022, 'Bengaluru'),
(11, '1DS23IS004', 'Rakesh Yadav', 3, 4, 7.45, 2023, 'Mysuru'),
(12, '1DS22ME001', 'Suresh Patil', 4, 6, 7.90, 2022, 'Hubballi'),
(13, '1DS22ME002', 'Bhavana Joshi', 4, 6, 8.30, 2022, 'Belagavi'),
(14, '1DS23CS015', 'Arnav Singh', 1, 4, 9.40, 2023, 'Bengaluru');

INSERT INTO courses (course_id, course_code, course_name, dept_id, credits) VALUES
(101, 'CS301', 'Database Management Systems', 1, 4),
(102, 'CS302', 'Data Structures & Algorithms', 1, 4),
(103, 'CS305', 'Operating Systems', 1, 4),
(104, 'EC301', 'Digital Signal Processing', 2, 4),
(105, 'EC304', 'Embedded Systems', 2, 3),
(106, 'IS301', 'Cloud Computing Fundamentals', 3, 3),
(107, 'ME301', 'Thermodynamics', 4, 4),
(108, 'CS410', 'Distributed Systems', 1, 3);

INSERT INTO enrollments (enrollment_id, student_id, course_id, score, grade, enrolled_on) VALUES
(1, 1, 101, 94, 'S', '2024-08-05'),
(2, 1, 102, 91, 'S', '2024-08-05'),
(3, 2, 101, 84, 'A', '2024-08-05'),
(4, 2, 103, 79, 'B', '2024-08-06'),
(5, 3, 101, 76, 'B', '2024-08-06'),
(6, 3, 102, 81, 'A', '2024-08-06'),
(7, 4, 101, 62, 'C', '2024-08-07'),
(8, 5, 102, 90, 'S', '2024-08-07'),
(9, 6, 104, 82, 'A', '2024-08-08'),
(10, 6, 105, 78, 'B', '2024-08-08'),
(11, 7, 104, 89, 'A', '2024-08-08'),
(12, 7, 101, 87, 'A', '2024-08-09'),
(13, 8, 105, 71, 'B', '2024-08-09'),
(14, 9, 106, 93, 'S', '2024-08-10'),
(15, 9, 101, 88, 'A', '2024-08-10'),
(16, 10, 106, 85, 'A', '2024-08-10'),
(17, 11, 106, 74, 'B', '2024-08-11'),
(18, 12, 107, 77, 'B', '2024-08-11'),
(19, 13, 107, 86, 'A', '2024-08-12'),
(20, 14, 101, 96, 'S', '2024-08-12'),
(21, 14, 102, NULL, NULL, '2024-08-12');
`
    },
    {
        id: 'ecommerce',
        name: 'E-commerce Database',
        version: '1.0.0',
        isDefault: false,
        difficulty: 'Intermediate',
        summary: 'Online retail customers, product catalog, orders, payment methods, and multi-item line totals.',
        tables: ['customers', 'products', 'orders', 'order_items'],
        seedSql: `
CREATE TABLE customers (
    customer_id INTEGER PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    city VARCHAR(60) NOT NULL,
    tier VARCHAR(20) NOT NULL DEFAULT 'standard',
    signup_date DATE NOT NULL
);

CREATE TABLE products (
    product_id INTEGER PRIMARY KEY,
    product_name VARCHAR(120) NOT NULL,
    category VARCHAR(60) NOT NULL,
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price > 0),
    stock_qty INTEGER NOT NULL CHECK (stock_qty >= 0)
);

CREATE TABLE orders (
    order_id INTEGER PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
    order_date DATE NOT NULL,
    status VARCHAR(30) NOT NULL,
    total_amount NUMERIC(12, 2) NOT NULL,
    payment_method VARCHAR(30) NOT NULL
);

CREATE TABLE order_items (
    item_id INTEGER PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(order_id),
    product_id INTEGER NOT NULL REFERENCES products(product_id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10, 2) NOT NULL
);

INSERT INTO customers (customer_id, full_name, email, city, tier, signup_date) VALUES
(1, 'Raghav Rao', 'raghav@shop.in', 'Bengaluru', 'gold', '2023-01-12'),
(2, 'Nandini Das', 'nandini@shop.in', 'Mumbai', 'platinum', '2022-11-05'),
(3, 'Sandeep Nair', 'sandeep@shop.in', 'Chennai', 'standard', '2023-06-18'),
(4, 'Aishwarya Menon', 'aishwarya@shop.in', 'Bengaluru', 'gold', '2023-03-22'),
(5, 'Tarun Malhotra', 'tarun@shop.in', 'Delhi', 'standard', '2024-01-09'),
(6, 'Shruti Kulkarni', 'shruti@shop.in', 'Pune', 'platinum', '2022-09-14'),
(7, 'Vivek Sharma', 'vivek@shop.in', 'Hyderabad', 'gold', '2023-08-30'),
(8, 'Lakshmi Prasad', 'lakshmi@shop.in', 'Bengaluru', 'standard', '2024-02-20'),
(9, 'Gaurav Mehta', 'gaurav@shop.in', 'Ahmedabad', 'standard', '2024-04-11'),
(10, 'Sonia Kapoor', 'sonia@shop.in', 'Mumbai', 'gold', '2023-05-02');

INSERT INTO products (product_id, product_name, category, unit_price, stock_qty) VALUES
(101, 'Mechanical Keyboard Pro', 'Electronics', 5499, 42),
(102, '27-inch 4K IPS Monitor', 'Electronics', 24999, 15),
(103, 'USB-C Docking Hub', 'Accessories', 2999, 85),
(104, 'Noise Cancelling Headphones', 'Audio', 12999, 28),
(105, 'Ergonomic Laptop Stand', 'Accessories', 1899, 110),
(106, 'Wireless Ergonomic Mouse', 'Electronics', 3299, 64),
(107, 'Desk Mat XL', 'Accessories', 999, 150),
(108, 'Portable SSD 1TB', 'Storage', 7999, 34),
(109, 'Webcam 1080p Studio', 'Electronics', 4499, 22),
(110, 'Smart LED Desk Lamp', 'Home Office', 2499, 0);

INSERT INTO orders (order_id, customer_id, order_date, status, total_amount, payment_method) VALUES
(1001, 1, '2024-09-02', 'delivered', 8498, 'UPI'),
(1002, 2, '2024-09-04', 'delivered', 37998, 'Credit Card'),
(1003, 3, '2024-09-05', 'cancelled', 1899, 'UPI'),
(1004, 4, '2024-09-08', 'delivered', 14898, 'Net Banking'),
(1005, 2, '2024-09-12', 'delivered', 7999, 'Credit Card'),
(1006, 6, '2024-09-15', 'delivered', 30498, 'Credit Card'),
(1007, 7, '2024-09-18', 'shipped', 9798, 'UPI'),
(1008, 1, '2024-09-21', 'delivered', 7999, 'UPI'),
(1009, 5, '2024-09-24', 'pending', 4298, 'Debit Card'),
(1010, 6, '2024-09-27', 'delivered', 12999, 'UPI'),
(1011, 10, '2024-10-01', 'delivered', 6498, 'Credit Card'),
(1012, 4, '2024-10-04', 'shipped', 4499, 'UPI');

INSERT INTO order_items (item_id, order_id, product_id, quantity, unit_price) VALUES
(1, 1001, 101, 1, 5499),
(2, 1001, 103, 1, 2999),
(3, 1002, 102, 1, 24999),
(4, 1002, 104, 1, 12999),
(5, 1003, 105, 1, 1899),
(6, 1004, 104, 1, 12999),
(7, 1004, 105, 1, 1899),
(8, 1005, 108, 1, 7999),
(9, 1006, 102, 1, 24999),
(10, 1006, 101, 1, 5499),
(11, 1007, 101, 1, 5499),
(12, 1007, 106, 1, 3299),
(13, 1007, 107, 1, 999),
(14, 1008, 108, 1, 7999),
(15, 1009, 106, 1, 3299),
(16, 1009, 107, 1, 999),
(17, 1010, 104, 1, 12999),
(18, 1011, 101, 1, 5499),
(19, 1011, 107, 1, 999),
(20, 1012, 109, 1, 4499);
`
    },
    {
        id: 'hospital',
        name: 'Hospital Management Database',
        version: '1.0.0',
        isDefault: false,
        difficulty: 'Intermediate',
        summary: 'Clinical doctors, specializations, patient demographics, appointments, diagnoses, and prescriptions.',
        tables: ['doctors', 'patients', 'appointments', 'prescriptions'],
        seedSql: `
CREATE TABLE doctors (
    doctor_id INTEGER PRIMARY KEY,
    doctor_name VARCHAR(100) NOT NULL,
    specialization VARCHAR(80) NOT NULL,
    consultation_fee NUMERIC(8, 2) NOT NULL,
    experience_years INTEGER NOT NULL,
    ward VARCHAR(40) NOT NULL
);

CREATE TABLE patients (
    patient_id INTEGER PRIMARY KEY,
    patient_name VARCHAR(100) NOT NULL,
    age INTEGER NOT NULL CHECK (age >= 0),
    gender VARCHAR(15) NOT NULL,
    blood_group VARCHAR(5) NOT NULL,
    city VARCHAR(60) NOT NULL,
    admitted_on DATE NOT NULL
);

CREATE TABLE appointments (
    appointment_id INTEGER PRIMARY KEY,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id),
    doctor_id INTEGER NOT NULL REFERENCES doctors(doctor_id),
    appointment_date DATE NOT NULL,
    diagnosis VARCHAR(120),
    status VARCHAR(25) NOT NULL,
    fee_paid NUMERIC(8, 2) NOT NULL DEFAULT 0
);

CREATE TABLE prescriptions (
    prescription_id INTEGER PRIMARY KEY,
    appointment_id INTEGER NOT NULL REFERENCES appointments(appointment_id),
    medicine_name VARCHAR(100) NOT NULL,
    dosage_mg INTEGER NOT NULL,
    days INTEGER NOT NULL
);

INSERT INTO doctors (doctor_id, doctor_name, specialization, consultation_fee, experience_years, ward) VALUES
(1, 'Dr. Arvind Krishnan', 'Cardiology', 1200, 16, 'Cardiac Wing'),
(2, 'Dr. Sunita Deshmukh', 'Neurology', 1100, 13, 'Neuro Wing'),
(3, 'Dr. Ramesh Rao', 'Orthopedics', 900, 11, 'Ortho Ward'),
(4, 'Dr. Kavitha Nair', 'General Medicine', 600, 9, 'OPD Block'),
(5, 'Dr. Farhan Siddiqui', 'Pediatrics', 700, 8, 'Child Care'),
(6, 'Dr. Anuradha Shetty', 'Dermatology', 750, 7, 'OPD Block');

INSERT INTO patients (patient_id, patient_name, age, gender, blood_group, city, admitted_on) VALUES
(101, 'Mahesh Kumar', 54, 'Male', 'O+', 'Bengaluru', '2024-09-01'),
(102, 'Savitha Devi', 42, 'Female', 'A+', 'Mysuru', '2024-09-03'),
(103, 'Rohan Hegde', 29, 'Male', 'B+', 'Bengaluru', '2024-09-05'),
(104, 'Geetha Rani', 63, 'Female', 'AB+', 'Tumakuru', '2024-09-07'),
(105, 'Ayaan Khan', 8, 'Male', 'O+', 'Bengaluru', '2024-09-10'),
(106, 'Prakash Shetty', 47, 'Male', 'B-', 'Mangaluru', '2024-09-12'),
(107, 'Nirmala Rao', 35, 'Female', 'A+', 'Bengaluru', '2024-09-14'),
(108, 'Devika Nair', 51, 'Female', 'O-', 'Hubballi', '2024-09-16'),
(109, 'Santosh Gowda', 38, 'Male', 'B+', 'Bengaluru', '2024-09-18'),
(110, 'Meenakshi Iyer', 67, 'Female', 'A-', 'Mysuru', '2024-09-20');

INSERT INTO appointments (appointment_id, patient_id, doctor_id, appointment_date, diagnosis, status, fee_paid) VALUES
(1, 101, 1, '2024-09-02', 'Hypertension', 'completed', 1200),
(2, 102, 2, '2024-09-04', 'Migraine', 'completed', 1100),
(3, 103, 3, '2024-09-06', 'Ligament Sprain', 'completed', 900),
(4, 104, 1, '2024-09-08', 'Arrhythmia', 'completed', 1200),
(5, 105, 5, '2024-09-11', 'Viral Fever', 'completed', 700),
(6, 106, 4, '2024-09-13', 'Type-2 Diabetes Check', 'completed', 600),
(7, 107, 4, '2024-09-15', 'Seasonal Allergy', 'completed', 600),
(8, 108, 1, '2024-09-17', 'Chest Discomfort', 'completed', 1200),
(9, 101, 4, '2024-09-19', 'Follow-up Routine', 'completed', 600),
(10, 109, 3, '2024-09-21', NULL, 'scheduled', 0),
(11, 110, 2, '2024-09-22', 'Neuropathy', 'completed', 1100),
(12, 104, 4, '2024-09-24', 'Blood Pressure Review', 'cancelled', 0);

INSERT INTO prescriptions (prescription_id, appointment_id, medicine_name, dosage_mg, days) VALUES
(1, 1, 'Amlodipine', 5, 30),
(2, 2, 'Sumatriptan', 50, 7),
(3, 3, 'Ibuprofen', 400, 10),
(4, 4, 'Metoprolol', 25, 30),
(5, 5, 'Paracetamol', 250, 5),
(6, 6, 'Metformin', 500, 60),
(7, 7, 'Cetirizine', 10, 14),
(8, 8, 'Atorvastatin', 20, 30),
(9, 11, 'Gabapentin', 300, 30);
`
    },
    {
        id: 'library',
        name: 'Library Management Database',
        version: '1.0.0',
        isDefault: false,
        difficulty: 'Beginner',
        summary: 'Authors, book inventory, library members, active/returned loans, due dates, and late fines.',
        tables: ['authors', 'books', 'members', 'loans'],
        seedSql: `
CREATE TABLE authors (
    author_id INTEGER PRIMARY KEY,
    author_name VARCHAR(100) NOT NULL,
    country VARCHAR(60) NOT NULL,
    birth_year INTEGER NOT NULL
);

CREATE TABLE books (
    book_id INTEGER PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    author_id INTEGER NOT NULL REFERENCES authors(author_id),
    genre VARCHAR(50) NOT NULL,
    published_year INTEGER NOT NULL,
    copies_available INTEGER NOT NULL CHECK (copies_available >= 0),
    isbn VARCHAR(30) UNIQUE NOT NULL
);

CREATE TABLE members (
    member_id INTEGER PRIMARY KEY,
    member_name VARCHAR(100) NOT NULL,
    membership_type VARCHAR(25) NOT NULL,
    joined_date DATE NOT NULL,
    city VARCHAR(60) NOT NULL
);

CREATE TABLE loans (
    loan_id INTEGER PRIMARY KEY,
    book_id INTEGER NOT NULL REFERENCES books(book_id),
    member_id INTEGER NOT NULL REFERENCES members(member_id),
    issued_date DATE NOT NULL,
    due_date DATE NOT NULL,
    return_date DATE,
    fine_amount NUMERIC(8, 2) NOT NULL DEFAULT 0
);

INSERT INTO authors (author_id, author_name, country, birth_year) VALUES
(1, 'Martin Kleppmann', 'United Kingdom', 1981),
(2, 'Thomas H. Cormen', 'United States', 1956),
(3, 'Robert C. Martin', 'United States', 1952),
(4, 'Sudha Murty', 'India', 1950),
(5, 'Brian Kernighan', 'Canada', 1942),
(6, 'Alex Xu', 'United States', 1984);

INSERT INTO books (book_id, title, author_id, genre, published_year, copies_available, isbn) VALUES
(101, 'Designing Data-Intensive Applications', 1, 'Systems', 2017, 4, '978-1449373320'),
(102, 'Introduction to Algorithms', 2, 'Algorithms', 2009, 6, '978-0262033848'),
(103, 'Clean Code', 3, 'Software Engineering', 2008, 5, '978-0132350884'),
(104, 'Clean Architecture', 3, 'Software Engineering', 2017, 3, '978-0134494166'),
(105, 'Wise and Otherwise', 4, 'Non-Fiction', 2002, 7, '978-0143062226'),
(106, 'The C Programming Language', 5, 'Programming', 1988, 8, '978-0131103627'),
(107, 'System Design Interview Vol 1', 6, 'Systems', 2020, 4, '979-8664653403'),
(108, 'System Design Interview Vol 2', 6, 'Systems', 2022, 2, '978-1736049112'),
(109, 'The Practice of Programming', 5, 'Programming', 1999, 3, '978-0201615869');

INSERT INTO members (member_id, member_name, membership_type, joined_date, city) VALUES
(1, 'Akash Verma', 'Student', '2023-08-15', 'Bengaluru'),
(2, 'Bhavya Rao', 'Student', '2023-08-20', 'Bengaluru'),
(3, 'Chandan Hegde', 'Faculty', '2021-06-10', 'Mysuru'),
(4, 'Deepthi Nair', 'Student', '2024-01-12', 'Bengaluru'),
(5, 'Eshwar Reddy', 'Research', '2022-09-01', 'Hyderabad'),
(6, 'Farida Begum', 'Faculty', '2020-07-19', 'Bengaluru'),
(7, 'Girish Kumar', 'Student', '2024-02-05', 'Tumakuru'),
(8, 'Hema Malini', 'Student', '2023-11-11', 'Bengaluru');

INSERT INTO loans (loan_id, book_id, member_id, issued_date, due_date, return_date, fine_amount) VALUES
(1, 101, 1, '2024-08-01', '2024-08-15', '2024-08-14', 0),
(2, 102, 2, '2024-08-05', '2024-08-19', '2024-08-24', 50),
(3, 103, 1, '2024-08-18', '2024-09-01', '2024-08-30', 0),
(4, 107, 3, '2024-09-01', '2024-09-21', '2024-09-18', 0),
(5, 101, 4, '2024-09-10', '2024-09-24', NULL, 0),
(6, 106, 5, '2024-09-12', '2024-09-26', '2024-10-02', 60),
(7, 108, 2, '2024-09-15', '2024-09-29', NULL, 0),
(8, 104, 6, '2024-09-18', '2024-10-08', '2024-10-05', 0),
(9, 105, 7, '2024-09-20', '2024-10-04', NULL, 0),
(10, 102, 1, '2024-09-22', '2024-10-06', '2024-10-09', 30),
(11, 107, 4, '2024-09-25', '2024-10-09', NULL, 0);
`
    },
    {
        id: 'banking',
        name: 'Banking Database',
        version: '1.0.0',
        isDefault: false,
        difficulty: 'Advanced',
        summary: 'Bank branches, KYC-verified customers, savings/current accounts, balances, and multi-channel transactions.',
        tables: ['branches', 'customers', 'accounts', 'transactions'],
        seedSql: `
CREATE TABLE branches (
    branch_id INTEGER PRIMARY KEY,
    branch_name VARCHAR(100) NOT NULL,
    city VARCHAR(60) NOT NULL,
    ifsc_code VARCHAR(20) UNIQUE NOT NULL
);

CREATE TABLE customers (
    customer_id INTEGER PRIMARY KEY,
    customer_name VARCHAR(100) NOT NULL,
    city VARCHAR(60) NOT NULL,
    kyc_verified BOOLEAN NOT NULL DEFAULT true,
    created_at DATE NOT NULL
);

CREATE TABLE accounts (
    account_id INTEGER PRIMARY KEY,
    account_number VARCHAR(24) UNIQUE NOT NULL,
    customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
    branch_id INTEGER NOT NULL REFERENCES branches(branch_id),
    account_type VARCHAR(25) NOT NULL,
    balance NUMERIC(14, 2) NOT NULL CHECK (balance >= 0),
    opened_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active'
);

CREATE TABLE transactions (
    txn_id INTEGER PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES accounts(account_id),
    txn_type VARCHAR(20) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    txn_date TIMESTAMP NOT NULL,
    description VARCHAR(120) NOT NULL,
    channel VARCHAR(30) NOT NULL
);

INSERT INTO branches (branch_id, branch_name, city, ifsc_code) VALUES
(1, 'Koramangala Main', 'Bengaluru', 'ETHB0001001'),
(2, 'Indiranagar Tech', 'Bengaluru', 'ETHB0001002'),
(3, 'Bandra West', 'Mumbai', 'ETHB0002001'),
(4, 'Hitech City', 'Hyderabad', 'ETHB0003001'),
(5, 'Mysuru Heritage', 'Mysuru', 'ETHB0004001');

INSERT INTO customers (customer_id, customer_name, city, kyc_verified, created_at) VALUES
(1, 'Rajeshwar Nair', 'Bengaluru', true, '2021-04-10'),
(2, 'Anitha Deshpande', 'Mumbai', true, '2021-09-18'),
(3, 'Srinath Reddy', 'Hyderabad', true, '2022-02-04'),
(4, 'Kavitha Murthy', 'Bengaluru', true, '2022-07-12'),
(5, 'Mohan Das', 'Mysuru', false, '2023-01-22'),
(6, 'Pallavi Joshi', 'Bengaluru', true, '2023-05-15'),
(7, 'Nitin Verma', 'Mumbai', true, '2023-10-08'),
(8, 'Swathi Rao', 'Hyderabad', true, '2024-01-19');

INSERT INTO accounts (account_id, account_number, customer_id, branch_id, account_type, balance, opened_date, status) VALUES
(101, 'ETH10000101', 1, 1, 'savings', 245000.00, '2021-04-12', 'active'),
(102, 'ETH10000102', 1, 2, 'current', 580000.00, '2022-01-15', 'active'),
(103, 'ETH10000103', 2, 3, 'savings', 412500.00, '2021-09-20', 'active'),
(104, 'ETH10000104', 3, 4, 'savings', 129000.00, '2022-02-08', 'active'),
(105, 'ETH10000105', 4, 1, 'salary', 88500.00, '2022-07-15', 'active'),
(106, 'ETH10000106', 5, 5, 'savings', 14200.00, '2023-01-25', 'frozen'),
(107, 'ETH10000107', 6, 2, 'savings', 318000.00, '2023-05-18', 'active'),
(108, 'ETH10000108', 7, 3, 'current', 745000.00, '2023-10-10', 'active'),
(109, 'ETH10000109', 8, 4, 'salary', 95000.00, '2024-01-22', 'active');

INSERT INTO transactions (txn_id, account_id, txn_type, amount, txn_date, description, channel) VALUES
(1001, 101, 'credit', 85000, '2024-09-01 09:15:00', 'Monthly Salary Credit', 'NEFT'),
(1002, 101, 'debit', 18500, '2024-09-03 14:20:00', 'House Rent Transfer', 'UPI'),
(1003, 102, 'credit', 210000, '2024-09-04 11:05:00', 'Client Retainer Settlement', 'RTGS'),
(1004, 102, 'debit', 42000, '2024-09-06 16:40:00', 'Cloud Infrastructure Bill', 'NEFT'),
(1005, 103, 'credit', 120000, '2024-09-05 10:00:00', 'Consulting Payout', 'IMPS'),
(1006, 103, 'debit', 24000, '2024-09-08 19:12:00', 'Mutual Fund SIP', 'AUTO_DEBIT'),
(1007, 104, 'debit', 6500, '2024-09-09 12:30:00', 'Utility & Broadband', 'UPI'),
(1008, 105, 'credit', 72000, '2024-09-01 09:30:00', 'Monthly Salary Credit', 'NEFT'),
(1009, 105, 'debit', 12000, '2024-09-10 18:05:00', 'Credit Card Bill', 'UPI'),
(1010, 107, 'credit', 95000, '2024-09-11 10:45:00', 'Dividend Credit', 'NEFT'),
(1011, 107, 'debit', 15000, '2024-09-14 15:10:00', 'Travel Booking', 'CARD'),
(1012, 108, 'credit', 350000, '2024-09-15 11:20:00', 'Enterprise Invoice #402', 'RTGS'),
(1013, 108, 'debit', 110000, '2024-09-16 17:00:00', 'Vendor Payout', 'NEFT'),
(1014, 109, 'credit', 68000, '2024-09-01 09:40:00', 'Monthly Salary Credit', 'NEFT'),
(1015, 101, 'debit', 3200, '2024-09-18 20:15:00', 'Grocery & Dining', 'UPI');
`
    }
];

const getDatasetById = (id) => SQL_LAB_DATASETS.find((d) => d.id === id) || SQL_LAB_DATASETS[0];

module.exports = {
    SQL_LAB_DATASETS,
    getDatasetById
};
