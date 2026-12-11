import type { LanguageSpec, LearningRoadmap, NavItem } from '../types/katta.ts';

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', description: 'Personal workspace overview and quick launch', category: 'core' },
  { id: 'compiler', label: 'Code Compiler', shortLabel: 'Compiler', description: 'Monaco IDE with isolated sandbox execution', category: 'core' },
  { id: 'ml-lab', label: 'ML Lab', shortLabel: 'ML Lab', description: 'Dataset prep, training, evaluation, and export', category: 'ai-ml' },
  { id: 'deep-learning', label: 'Deep Learning', shortLabel: 'Deep Learning', description: 'Neural network architect and training monitor', category: 'ai-ml' },
  { id: 'web-studio', label: 'Web Studio', shortLabel: 'Web Studio', description: 'Frontend live preview and backend starters', category: 'web-data' },
  { id: 'api-toolkit', label: 'API Toolkit', shortLabel: 'API Toolkit', description: 'HTTP tester, collections, and OpenAPI generator', category: 'web-data' },
  { id: 'database-tools', label: 'Database Tools', shortLabel: 'Database', description: 'SQLite workspace runner, ER diagrams, and schemas', category: 'web-data' },
  { id: 'devops', label: 'DevOps', shortLabel: 'DevOps', description: 'Docker, Kubernetes, CI/CD, Linux lab, and GitHub', category: 'web-data' },
  { id: 'ai-toolkit', label: 'AI Toolkit', shortLabel: 'AI Toolkit', description: 'Live Gemini code, SQL, regex, and prompt studio', category: 'ai-ml' },
  { id: 'data-science', label: 'Data Science', shortLabel: 'Data Science', description: 'Statistical profiling, correlation, and visual reports', category: 'ai-ml' },
  { id: 'learning-hub', label: 'Learning Hub', shortLabel: 'Learning', description: '15 structured roadmaps, challenges, and certificates', category: 'workspace' },
  { id: 'projects', label: 'Projects', shortLabel: 'Projects', description: 'Multi-file repositories, versions, and documentation', category: 'workspace' },
  { id: 'settings', label: 'Settings & Admin', shortLabel: 'Settings', description: 'Account security, data export, plans, and admin console', category: 'workspace' },
];

export const LANGUAGES: LanguageSpec[] = [
  // Beginner
  {
    id: 'python',
    name: 'Python 3',
    level: 'Beginner',
    monacoId: 'python',
    extension: 'py',
    localSupported: true,
    starterCode: `def fibonacci(n: int) -> list[int]:
    seq = [0, 1]
    for _ in range(2, n):
        seq.append(seq[-1] + seq[-2])
    return seq[:n]

if __name__ == "__main__":
    import sys
    raw = sys.stdin.read().strip()
    count = int(raw) if raw else 8
    print("Fibonacci:", fibonacci(count))
`,
  },
  {
    id: 'c',
    name: 'C (GCC)',
    level: 'Beginner',
    monacoId: 'c',
    extension: 'c',
    localSupported: true,
    starterCode: `#include <stdio.h>

int main(void) {
    int n = 5;
    if (scanf("%d", &n) != 1) {
        n = 5;
    }
    long long fact = 1;
    for (int i = 2; i <= n; i++) {
        fact *= i;
    }
    printf("Factorial(%d) = %lld\\n", n, fact);
    return 0;
}
`,
  },
  {
    id: 'cpp',
    name: 'C++17 (G++)',
    level: 'Beginner',
    monacoId: 'cpp',
    extension: 'cpp',
    localSupported: true,
    starterCode: `#include <iostream>
#include <vector>
#include <algorithm>

int main() {
    std::vector<int> nums = {42, 7, 19, 3, 88, 12};
    std::sort(nums.begin(), nums.end());
    std::cout << "Sorted:";
    for (int v : nums) std::cout << " " << v;
    std::cout << "\\n";
    return 0;
}
`,
  },
  {
    id: 'javascript',
    name: 'JavaScript (Node)',
    level: 'Beginner',
    monacoId: 'javascript',
    extension: 'mjs',
    localSupported: true,
    starterCode: `const tasks = [
  { name: 'Compile Kernel', ms: 12 },
  { name: 'Train Model', ms: 48 },
  { name: 'Deploy Bundle', ms: 19 },
];

const total = tasks.reduce((acc, t) => acc + t.ms, 0);
console.log(JSON.stringify({ totalMs: total, count: tasks.length }, null, 2));
`,
  },
  {
    id: 'java',
    name: 'Java 17',
    level: 'Beginner',
    monacoId: 'java',
    extension: 'java',
    localSupported: false,
    starterCode: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello from Devlopers Library Java!");
    }
}
`,
  },
  // Intermediate
  {
    id: 'typescript',
    name: 'TypeScript',
    level: 'Intermediate',
    monacoId: 'typescript',
    extension: 'ts',
    localSupported: true,
    starterCode: `interface Metric {
  service: string;
  latencyMs: number;
}

const metrics: Metric[] = [
  { service: 'auth', latencyMs: 14 },
  { service: 'sandbox', latencyMs: 38 },
  { service: 'ml-engine', latencyMs: 62 },
];

const avg = metrics.reduce((s, m) => s + m.latencyMs, 0) / metrics.length;
console.log(\`Average latency: \${avg.toFixed(1)} ms\`);
`,
  },
  {
    id: 'csharp',
    name: 'C# (.NET)',
    level: 'Intermediate',
    monacoId: 'csharp',
    extension: 'cs',
    localSupported: false,
    starterCode: `using System;\n\nclass Program {\n  static void Main() {\n    Console.WriteLine("Hello from C#");\n  }\n}\n`,
  },
  {
    id: 'php',
    name: 'PHP 8',
    level: 'Intermediate',
    monacoId: 'php',
    extension: 'php',
    localSupported: false,
    starterCode: `<?php\necho "Hello from PHP 8\\n";\n`,
  },
  {
    id: 'ruby',
    name: 'Ruby',
    level: 'Intermediate',
    monacoId: 'ruby',
    extension: 'rb',
    localSupported: false,
    starterCode: `puts "Hello from Ruby #{RUBY_VERSION}"\n`,
  },
  {
    id: 'go',
    name: 'Go',
    level: 'Intermediate',
    monacoId: 'go',
    extension: 'go',
    localSupported: false,
    starterCode: `package main\nimport "fmt"\nfunc main() {\n  fmt.Println("Hello from Go!")\n}\n`,
  },
  {
    id: 'rust',
    name: 'Rust',
    level: 'Intermediate',
    monacoId: 'rust',
    extension: 'rs',
    localSupported: false,
    starterCode: `fn main() {\n    println!("Hello from Rust!");\n}\n`,
  },
  {
    id: 'kotlin',
    name: 'Kotlin',
    level: 'Intermediate',
    monacoId: 'kotlin',
    extension: 'kt',
    localSupported: false,
    starterCode: `fun main() {\n    println("Hello from Kotlin!")\n}\n`,
  },
  {
    id: 'swift',
    name: 'Swift',
    level: 'Intermediate',
    monacoId: 'swift',
    extension: 'swift',
    localSupported: false,
    starterCode: `print("Hello from Swift!")\n`,
  },
  // Advanced
  {
    id: 'sql',
    name: 'SQL (SQLite)',
    level: 'Advanced',
    monacoId: 'sql',
    extension: 'sql',
    localSupported: true,
    starterCode: `CREATE TABLE engineers (id INTEGER PRIMARY KEY, name TEXT, specialty TEXT, years INTEGER);
INSERT INTO engineers VALUES (1, 'Ananya', 'Distributed Systems', 6);
INSERT INTO engineers VALUES (2, 'Rohan', 'Machine Learning', 4);
INSERT INTO engineers VALUES (3, 'Claire', 'Security', 7);

SELECT specialty, COUNT(*) AS headcount, AVG(years) AS avg_experience
FROM engineers
GROUP BY specialty
ORDER BY avg_experience DESC;
`,
  },
  {
    id: 'bash',
    name: 'Bash (Restricted)',
    level: 'Advanced',
    monacoId: 'shell',
    extension: 'sh',
    localSupported: true,
    starterCode: `echo "Workspace shell sandbox"
for i in 1 2 3 4 5; do
  echo "Step $i: ready"
done
`,
  },
  { id: 'r', name: 'R', level: 'Advanced', monacoId: 'r', extension: 'r', localSupported: false, starterCode: `cat("Mean:", mean(c(10, 20, 30, 40)), "\\n")\n` },
  { id: 'dart', name: 'Dart', level: 'Advanced', monacoId: 'dart', extension: 'dart', localSupported: false, starterCode: `void main() => print('Hello from Dart');\n` },
  { id: 'scala', name: 'Scala', level: 'Advanced', monacoId: 'scala', extension: 'scala', localSupported: false, starterCode: `object Main extends App { println("Hello from Scala") }\n` },
  { id: 'perl', name: 'Perl', level: 'Advanced', monacoId: 'perl', extension: 'pl', localSupported: false, starterCode: `print "Hello from Perl\\n";\n` },
  { id: 'haskell', name: 'Haskell', level: 'Advanced', monacoId: 'plaintext', extension: 'hs', localSupported: false, starterCode: `main :: IO ()\nmain = putStrLn "Hello from Haskell"\n` },
  { id: 'lua', name: 'Lua', level: 'Advanced', monacoId: 'lua', extension: 'lua', localSupported: false, starterCode: `print("Hello from Lua")\n` },
  { id: 'julia', name: 'Julia', level: 'Advanced', monacoId: 'julia', extension: 'jl', localSupported: false, starterCode: `println("Hello from Julia")\n` },
  { id: 'objective-c', name: 'Objective-C', level: 'Advanced', monacoId: 'objective-c', extension: 'm', localSupported: false, starterCode: `#import <Foundation/Foundation.h>\nint main() { @autoreleasepool { NSLog(@"Hello"); } return 0; }\n` },
  { id: 'fortran', name: 'Fortran', level: 'Advanced', monacoId: 'plaintext', extension: 'f90', localSupported: false, starterCode: `program hello\n  print *, "Hello from Fortran"\nend program hello\n` },
];

export const SAMPLE_DATASETS: Record<string, { name: string; description: string; csv: string }> = {
  iris: {
    name: 'Iris Botanical Classification',
    description: '4 numeric petal/sepal features across 3 species classes (30 rows)',
    csv: `sepal_length,sepal_width,petal_length,petal_width,species
5.1,3.5,1.4,0.2,setosa
4.9,3.0,1.4,0.2,setosa
4.7,3.2,1.3,0.2,setosa
4.6,3.1,1.5,0.2,setosa
5.0,3.6,1.4,0.2,setosa
5.4,3.9,1.7,0.4,setosa
4.6,3.4,1.4,0.3,setosa
5.0,3.4,1.5,0.2,setosa
4.4,2.9,1.4,0.2,setosa
4.9,3.1,1.5,0.1,setosa
7.0,3.2,4.7,1.4,versicolor
6.4,3.2,4.5,1.5,versicolor
6.9,3.1,4.9,1.5,versicolor
5.5,2.3,4.0,1.3,versicolor
6.5,2.8,4.6,1.5,versicolor
5.7,2.8,4.5,1.3,versicolor
6.3,3.3,4.7,1.6,versicolor
4.9,2.4,3.3,1.0,versicolor
6.6,2.9,4.6,1.3,versicolor
5.2,2.7,3.9,1.4,versicolor
6.3,3.3,6.0,2.5,virginica
5.8,2.7,5.1,1.9,virginica
7.1,3.0,5.9,2.1,virginica
6.3,2.9,5.6,1.8,virginica
6.5,3.0,5.8,2.2,virginica
7.6,3.0,6.6,2.1,virginica
4.9,2.5,4.5,1.7,virginica
7.3,2.9,6.3,1.8,virginica
6.7,2.5,5.8,1.8,virginica
7.2,3.6,6.1,2.5,virginica`,
  },
  housing: {
    name: 'Real Estate Price Regression',
    description: 'House area, bedrooms, age, and distance to transit predicting price in $k (24 rows)',
    csv: `area_sqft,bedrooms,age_years,transit_km,price_k
1200,2,18,2.4,265
1500,3,12,1.8,330
1850,3,8,1.2,415
2200,4,5,0.9,495
980,2,25,3.5,210
1620,3,10,1.5,360
2450,4,3,0.7,560
1340,2,14,2.1,290
1980,4,7,1.1,445
2750,5,2,0.5,640
1120,2,20,2.9,240
1720,3,9,1.3,385
2050,4,6,1.0,465
1420,3,15,2.0,310
2600,4,4,0.8,595
1560,3,11,1.6,348
2310,4,5,0.9,520
1250,2,17,2.3,275
1890,3,8,1.2,422
2140,4,6,1.0,480
1040,2,22,3.1,228
1680,3,10,1.4,372
2890,5,1,0.4,675
1480,3,13,1.9,325`,
  },
  churn: {
    name: 'SaaS Customer Retention',
    description: 'Monthly usage hours, support tickets, tenure, and MRR predicting churn (20 rows)',
    csv: `tenure_months,usage_hours,support_tickets,mrr_usd,churned
2,8,5,29,yes
3,11,4,29,yes
1,5,6,19,yes
18,48,1,79,no
24,62,0,99,no
14,35,2,49,no
4,12,3,29,yes
30,75,0,149,no
5,14,4,29,yes
21,54,1,99,no
2,9,5,19,yes
16,41,1,79,no
6,16,3,49,yes
28,70,0,149,no
11,29,2,49,no
3,7,6,19,yes
19,50,1,79,no
8,20,3,49,yes
26,66,0,99,no
15,38,1,79,no`,
  },
};

export const LEARNING_ROADMAPS: LearningRoadmap[] = [
  {
    id: 'python',
    title: 'Python Engineering',
    category: 'Core Languages',
    description: 'From syntax fundamentals and data structures to decorators, typing, and clean scripting.',
    modules: [
      {
        id: 'py-1',
        title: 'Variables, Loops & Functions',
        level: 'Beginner',
        summary: 'Master Python control flow, list comprehensions, and type-annotated functions.',
        concepts: ['List Comprehensions', 'Type Hints', 'Standard Input Parsing'],
        exercisePrompt: 'Write a program that reads an integer N from stdin and prints the sum of squares from 1 to N.',
        starterLanguage: 'python',
        starterCode: `import sys\nn = int(sys.stdin.read().strip() or 5)\nprint(sum(i * i for i in range(1, n + 1)))\n`,
        testCases: [
          { stdin: '3', expected: '14' },
          { stdin: '5', expected: '55' },
        ],
        quiz: {
          question: 'Which expression creates a list of even squares from 0 to 8 in Python?',
          options: [
            '[x*x for x in range(10) if x % 2 == 0]',
            '{x*x for x in range(10)}',
            'map(range(10), x*x)',
            'list(range(0, 8, 2))',
          ],
          correctIndex: 0,
        },
      },
      {
        id: 'py-2',
        title: 'Dictionaries, Sets & Algorithms',
        level: 'Intermediate',
        summary: 'Solve O(n) lookup problems using hash maps, sets, and frequency counters.',
        concepts: ['Hash Maps', 'collections.Counter', 'Time Complexity'],
        exercisePrompt: 'Read a space-separated list of integers and print the count of unique values.',
        starterLanguage: 'python',
        starterCode: `import sys\nnums = sys.stdin.read().strip().split()\nprint(len(set(nums)))\n`,
        testCases: [
          { stdin: '1 2 2 3 4 4 5', expected: '5' },
          { stdin: '9 9 9', expected: '1' },
        ],
        quiz: {
          question: 'What is the average time complexity of membership check `x in my_set` in Python?',
          options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'c-prog',
    title: 'C Programming',
    category: 'Systems & Core',
    description: 'Pointers, manual memory layout, structs, bitwise operations, and systems compilation.',
    modules: [
      {
        id: 'c-1',
        title: 'Control Flow & Standard I/O',
        level: 'Beginner',
        summary: 'Work with formatted I/O, integer overflow bounds, and iterative loops in C.',
        concepts: ['scanf / printf', 'Stack Frames', 'GCC Flags'],
        exercisePrompt: 'Read an integer N from stdin and print N * 2.',
        starterLanguage: 'c',
        starterCode: `#include <stdio.h>\nint main(void) {\n    int n = 0;\n    if (scanf("%d", &n) == 1) printf("%d\\n", n * 2);\n    return 0;\n}\n`,
        testCases: [{ stdin: '21', expected: '42' }],
        quiz: {
          question: 'Which operator retrieves the memory address of a variable in C?',
          options: ['&', '*', '->', '%'],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'cpp-prog',
    title: 'C++ & STL',
    category: 'Systems & Core',
    description: 'Modern C++17, STL containers, iterators, RAII, and competitive programming speed.',
    modules: [
      {
        id: 'cpp-1',
        title: 'Vectors, Sorting & References',
        level: 'Beginner',
        summary: 'Use std::vector and std::sort with lambda comparators.',
        concepts: ['std::vector', 'RAII', 'Move Semantics'],
        exercisePrompt: 'Read two integers A and B from stdin and print A + B.',
        starterLanguage: 'cpp',
        starterCode: `#include <iostream>\nint main() {\n    long long a, b;\n    if (std::cin >> a >> b) std::cout << (a + b) << "\\n";\n    return 0;\n}\n`,
        testCases: [{ stdin: '15 27', expected: '42' }],
        quiz: {
          question: 'Which header provides std::sort in C++?',
          options: ['<algorithm>', '<vector>', '<numeric>', '<utility>'],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'java-prog',
    title: 'Java Architecture',
    category: 'Core Languages',
    description: 'OOP design, Collections framework, Streams API, and JVM concurrency fundamentals.',
    modules: [
      {
        id: 'java-1',
        title: 'Classes, Interfaces & Collections',
        level: 'Beginner',
        summary: 'Design immutable records, generic collections, and clean service abstractions.',
        concepts: ['Records & Interfaces', 'HashMap & ArrayList', 'JVM Memory Model'],
        exercisePrompt: 'Practice Java syntax in the quiz below (remote Judge0 required for live JVM execution).',
        starterLanguage: 'javascript',
        starterCode: `// Sandbox verification uses JS/Python unless Judge0 is configured\nconsole.log("Java module quiz active");\n`,
        testCases: [{ stdin: '', expected: 'Java module quiz active' }],
        quiz: {
          question: 'Which keyword prevents a Java class from being subclassed?',
          options: ['final', 'static', 'sealed', 'abstract'],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'dsa',
    title: 'Data Structures & Algorithms',
    category: 'Competitive Prep',
    description: 'Arrays, trees, graphs, dynamic programming, sliding window, and complexity analysis.',
    modules: [
      {
        id: 'dsa-1',
        title: 'Two Pointers & Sliding Window',
        level: 'Intermediate',
        summary: 'Reduce O(n^2) subarray searches to O(n) linear scans.',
        concepts: ['Sliding Window', 'Prefix Sums', 'Invariants'],
        exercisePrompt: 'Compute the maximum of an array passed as space-separated integers.',
        starterLanguage: 'python',
        starterCode: `import sys\narr = [int(x) for x in sys.stdin.read().split()]\nprint(max(arr) if arr else 0)\n`,
        testCases: [{ stdin: '4 19 2 88 15', expected: '88' }],
        quiz: {
          question: 'What data structure guarantees O(1) push and pop from both ends?',
          options: ['Deque', 'Binary Heap', 'Singly Linked List', 'Trie'],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'fullstack',
    title: 'Full-Stack Engineering',
    category: 'Web & Systems',
    description: 'End-to-end architecture across React, REST APIs, relational schemas, and auth sessions.',
    modules: [
      {
        id: 'fs-1',
        title: 'API Contracts & State Synchronization',
        level: 'Intermediate',
        summary: 'Design typed request/response schemas and idempotent REST endpoints.',
        concepts: ['REST Semantics', 'DTO Validation', 'Session Cookies'],
        exercisePrompt: 'Run a JSON validation script in TypeScript.',
        starterLanguage: 'typescript',
        starterCode: `const payload = { id: 1, status: 'ready' };\nconsole.log(payload.status.toUpperCase());\n`,
        testCases: [{ stdin: '', expected: 'READY' }],
        quiz: {
          question: 'Which HTTP status code indicates a newly created resource?',
          options: ['201 Created', '204 No Content', '304 Not Modified', '409 Conflict'],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'frontend',
    title: 'Frontend Engineering',
    category: 'Web & Systems',
    description: 'Accessible semantic HTML, modern CSS Grid/Flexbox, React hooks, and performance.',
    modules: [
      {
        id: 'fe-1',
        title: 'State & Accessibility Fundamentals',
        level: 'Beginner',
        summary: 'Build keyboard-navigable interfaces with clean state transitions.',
        concepts: ['ARIA Roles', 'React Memoization', 'Core Web Vitals'],
        exercisePrompt: 'Format a list of UI breakpoints in JavaScript.',
        starterLanguage: 'javascript',
        starterCode: `console.log(['mobile', 'tablet', 'desktop'].join(' -> '));\n`,
        testCases: [{ stdin: '', expected: 'mobile -> tablet -> desktop' }],
        quiz: {
          question: 'Which CSS property enables smooth compositor-only animations without layout reflow?',
          options: ['transform', 'width', 'margin-top', 'padding'],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'backend',
    title: 'Backend Engineering',
    category: 'Web & Systems',
    description: 'Express/FastAPI architecture, rate limiting, SQL parameterization, and caching.',
    modules: [
      {
        id: 'be-1',
        title: 'Rate Limiting & Input Sanitization',
        level: 'Intermediate',
        summary: 'Protect API endpoints against abuse, injection, and SSRF.',
        concepts: ['Token Bucket', 'Parameterized Queries', 'SSRF Guards'],
        exercisePrompt: 'Test a URL allowlist validator in JavaScript.',
        starterLanguage: 'javascript',
        starterCode: `const u = new URL('https://api.github.com/repos/vercel/next.js');\nconsole.log(u.protocol === 'https:' ? 'VALID' : 'BLOCKED');\n`,
        testCases: [{ stdin: '', expected: 'VALID' }],
        quiz: {
          question: 'Why must SQL queries use bound parameters instead of template string interpolation?',
          options: [
            'To separate SQL syntax from untrusted data and prevent SQL injection',
            'To bypass database indexes',
            'To convert integers into strings automatically',
            'To disable ACID transactions',
          ],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'ml',
    title: 'Machine Learning',
    category: 'AI & Data',
    description: 'Supervised/unsupervised algorithms, feature scaling, cross-validation, and metrics.',
    modules: [
      {
        id: 'ml-1',
        title: 'Bias-Variance Tradeoff & Evaluation',
        level: 'Intermediate',
        summary: 'Evaluate classifiers beyond accuracy using Precision, Recall, F1, and ROC-AUC.',
        concepts: ['Train/Test Split', 'StandardScaler', 'F1 Score'],
        exercisePrompt: 'Compute Precision in Python given TP=80, FP=20.',
        starterLanguage: 'python',
        starterCode: `tp, fp = 80, 20\nprint(f"{tp / (tp + fp):.2f}")\n`,
        testCases: [{ stdin: '', expected: '0.80' }],
        quiz: {
          question: 'When should you fit a StandardScaler?',
          options: [
            'Only on the training split, then transform both train and test splits',
            'On the combined train+test dataset before splitting',
            'Only on the target labels',
            'After evaluating the test predictions',
          ],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'dl',
    title: 'Deep Learning',
    category: 'AI & Data',
    description: 'Backpropagation, CNNs, LSTMs, Transformers, Attention, and optimization schedules.',
    modules: [
      {
        id: 'dl-1',
        title: 'Activations & Backpropagation',
        level: 'Intermediate',
        summary: 'Understand ReLU, Sigmoid, Softmax, and AdamW weight updates.',
        concepts: ['ReLU', 'Cross-Entropy Loss', 'Gradient Clipping'],
        exercisePrompt: 'Implement ReLU activation for a Python vector.',
        starterLanguage: 'python',
        starterCode: `x = [-3, -1, 0, 2, 5]\nprint([max(0, v) for v in x])\n`,
        testCases: [{ stdin: '', expected: '[0, 0, 0, 2, 5]' }],
        quiz: {
          question: 'Why do deep networks prefer ReLU over Sigmoid in hidden layers?',
          options: [
            'ReLU mitigates vanishing gradients for positive activations',
            'ReLU outputs values strictly between -1 and 0',
            'ReLU eliminates the need for backpropagation',
            'ReLU requires zero matrix multiplications',
          ],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'ds',
    title: 'Data Science',
    category: 'AI & Data',
    description: 'Exploratory data analysis, outlier detection, hypothesis testing, and storytelling.',
    modules: [
      {
        id: 'ds-1',
        title: 'Descriptive Statistics & Correlation',
        level: 'Beginner',
        summary: 'Distinguish mean vs median under skewed distributions and inspect Pearson r.',
        concepts: ['Quartiles', 'IQR Outliers', 'Pearson Correlation'],
        exercisePrompt: 'Calculate the mean of 10, 20, 30, 40 in Python.',
        starterLanguage: 'python',
        starterCode: `vals = [10, 20, 30, 40]\nprint(int(sum(vals) / len(vals)))\n`,
        testCases: [{ stdin: '', expected: '25' }],
        quiz: {
          question: 'Which statistic is more robust to extreme outliers?',
          options: ['Median', 'Arithmetic Mean', 'Range', 'Variance'],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'genai',
    title: 'Generative AI & RAG',
    category: 'AI & Data',
    description: 'Prompt engineering, structured outputs, embeddings, chunking, and evaluation.',
    modules: [
      {
        id: 'gai-1',
        title: 'Embeddings & Cosine Similarity',
        level: 'Intermediate',
        summary: 'Retrieve semantically relevant chunks using normalized vector dot products.',
        concepts: ['Chunk Overlap', 'Cosine Similarity', 'Structured JSON'],
        exercisePrompt: 'Compute dot product of two 3D vectors in Python.',
        starterLanguage: 'python',
        starterCode: `a, b = [1, 2, 3], [4, 5, 6]\nprint(sum(x * y for x, y in zip(a, b)))\n`,
        testCases: [{ stdin: '', expected: '32' }],
        quiz: {
          question: 'What range does cosine similarity take for non-negative embedding vectors?',
          options: ['0 to 1', '-100 to 100', '1 to Infinity', '0 to 256'],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'devops',
    title: 'DevOps & Containers',
    category: 'Infrastructure',
    description: 'Multi-stage Dockerfiles, Compose networks, GitHub Actions CI/CD, and Nginx.',
    modules: [
      {
        id: 'do-1',
        title: 'Multi-Stage Container Builds',
        level: 'Intermediate',
        summary: 'Minimize image attack surface and size with multi-stage Docker builds.',
        concepts: ['Layer Caching', 'Non-root USER', 'Healthchecks'],
        exercisePrompt: 'Validate container environment tags in Bash.',
        starterLanguage: 'bash',
        starterCode: `echo "ghcr.io/katta/api:v1.0.0"\n`,
        testCases: [{ stdin: '', expected: 'ghcr.io/katta/api:v1.0.0' }],
        quiz: {
          question: 'Why should production Docker containers run with a non-root USER instruction?',
          options: [
            'To enforce least privilege and limit blast radius if the process is compromised',
            'To speed up DNS lookups',
            'To allow privileged kernel modules',
            'To disable port binding',
          ],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'cloud',
    title: 'Cloud Computing',
    category: 'Infrastructure',
    description: 'Stateless services, autoscaling, object storage, VPC isolation, and observability.',
    modules: [
      {
        id: 'cl-1',
        title: 'Twelve-Factor Configuration',
        level: 'Beginner',
        summary: 'Separate config and secrets from code using runtime environment injection.',
        concepts: ['Env Separation', 'Graceful Shutdown', 'Health Probes'],
        exercisePrompt: 'Check config parsing in TypeScript.',
        starterLanguage: 'typescript',
        starterCode: `const port = Number(process.env.PORT ?? 3000);\nconsole.log(port);\n`,
        testCases: [{ stdin: '', expected: '3000' }],
        quiz: {
          question: 'Where should production database passwords and API secrets reside?',
          options: [
            'Server-side secret managers / runtime environment variables',
            'Committed in .env inside Git',
            'Hardcoded in frontend React components',
            'URL query parameters',
          ],
          correctIndex: 0,
        },
      },
    ],
  },
  {
    id: 'cybersecurity',
    title: 'Cybersecurity Engineering',
    category: 'Infrastructure',
    description: 'Argon2id hashing, OWASP Top 10 mitigations, CSP, CSRF, and sandbox isolation.',
    modules: [
      {
        id: 'sec-1',
        title: 'Password Hashing & Auth Defense',
        level: 'Intermediate',
        summary: 'Use memory-hard Argon2id with unique per-user salts and constant-time comparison.',
        concepts: ['Argon2id', 'Timing Attacks', 'HttpOnly Cookies'],
        exercisePrompt: 'Simulate constant-time string length validation in Python.',
        starterLanguage: 'python',
        starterCode: `import hmac\nprint(hmac.compare_digest("katta-token", "katta-token"))\n`,
        testCases: [{ stdin: '', expected: 'True' }],
        quiz: {
          question: 'Which cookie flag prevents client-side JavaScript from reading a session cookie?',
          options: ['HttpOnly', 'Path=/', 'Max-Age', 'Domain'],
          correctIndex: 0,
        },
      },
    ],
  },
];
