#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const ROOT = process.cwd();
const POLL_INTERVAL = 2000; // Enhanced polling interval
const COMPILE_TIMEOUT = 10000; // 10 second timeout for compilation

// Enhanced file tracking with metadata
const fileTimestamps = new Map();
const compilationCache = new Map(); 



// --- 0. TEMPLATES ---

const LIST_NODE_CODE = `

public class ListNode {

    public int val;

    public ListNode next;

    public ListNode() {}

    public ListNode(int val) { this.val = val; }

    public ListNode(int val, ListNode next) { this.val = val; this.next = next; }

    public static ListNode of(int... args) {

        if (args.length == 0) return null;

        ListNode head = new ListNode(args[0]);

        ListNode curr = head;

        for(int i=1; i<args.length; i++) {

            curr.next = new ListNode(args[i]);

            curr = curr.next;

        }

        return head;

    }

    @Override public String toString() { return val + (next != null ? "->" + next : ""); }

}`;



const TREE_NODE_CODE = `

public class TreeNode {

    public int val;

    public TreeNode left;

    public TreeNode right;

    public TreeNode() {}

    public TreeNode(int val) { this.val = val; }

    public TreeNode(int val, TreeNode left, TreeNode right) {

        this.val = val;

        this.left = left;

        this.right = right;

    }

}`;



const NODE_CODE = `

import java.util.List;

import java.util.ArrayList;

public class Node {

    public int val;

    public List<Node> children;

    public List<Node> neighbors;

    public Node next;

    public Node random;

    public Node() { children = new ArrayList<>(); neighbors = new ArrayList<>(); }

    public Node(int _val) { val = _val; children = new ArrayList<>(); neighbors = new ArrayList<>(); }

}`;



const NESTED_INT_CODE = `

import java.util.List;

public interface NestedInteger {

    public boolean isInteger();

    public Integer getInteger();

    public List<NestedInteger> getList();

}`;



// Enhanced console output with colors and timestamps
const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m'
};

function log(message, color = colors.cyan) {
    const timestamp = new Date().toLocaleTimeString();
    console.log(`${color}[${timestamp}] ${message}${colors.reset}`);
}

function logSuccess(message) {
    log(`✅ ${message}`, colors.green);
}

function logError(message) {
    log(`❌ ${message}`, colors.red);
}

function logWarning(message) {
    log(`⚠️  ${message}`, colors.yellow);
}

// Enhanced startup banner
console.log(`${colors.cyan}${colors.bright}`);
console.log('╔══════════════════════════════════════════════════════════════╗');
console.log('║                  🚀 LeetCode Local Runner                    ║');
console.log('║              Professional Java Solution Watcher              ║');
console.log('╚══════════════════════════════════════════════════════════════╝');
console.log(colors.reset);
log(`📂 Monitoring workspace: ${ROOT}`, colors.yellow);
log(`⏱️  Polling interval: ${POLL_INTERVAL}ms`, colors.blue);



// Enhanced main execution loop with error recovery
setInterval(() => {
    try {
        scanAndGenerate();
    } catch (error) {
        logError(`Unexpected error in main loop: ${error.message}`);
    }
}, POLL_INTERVAL);

// Initial scan
try {
    scanAndGenerate();
} catch (error) {
    logError(`Initial scan failed: ${error.message}`);
} 



function scanAndGenerate() {
    const dirs = getAllDirectories(ROOT);
    let processedCount = 0;
    
    dirs.forEach(dir => {
        const solutionPath = path.join(dir, "Solution.java");
        if (!fs.existsSync(solutionPath)) return;

        try {
            const stats = fs.statSync(solutionPath);
            const lastModified = stats.mtimeMs;
            const mainPath = path.join(dir, "Main.java");
            const mainExists = fs.existsSync(mainPath);

            // Enhanced change detection
            const hasChanged = !fileTimestamps.has(solutionPath) || 
                             fileTimestamps.get(solutionPath) !== lastModified;
            
            if (hasChanged || !mainExists) {
                fileTimestamps.set(solutionPath, lastModified);
                const content = fs.readFileSync(solutionPath, "utf8");
                
                if (processFile(dir, content, "Solution.java")) {
                    processedCount++;
                    
                    // Optional: Auto-compile and run
                    if (process.argv.includes('--auto-run')) {
                        compileAndRun(dir);
                    }
                }
            }
        } catch (err) {
            logError(`Error processing ${path.relative(ROOT, dir)}: ${err.message}`);
        }
    });
    
    if (processedCount > 0) {
        log(`📊 Processed ${processedCount} solution(s)`, colors.magenta);
    }
}



// Enhanced compilation and execution function
function compileAndRun(dir) {
    const mainPath = path.join(dir, "Main.java");
    const classPath = path.join(dir, "Main.class");
    
    try {
        // Clean previous compilation
        if (fs.existsSync(classPath)) {
            fs.unlinkSync(classPath);
        }
        
        // Compile
        log(`🔨 Compiling ${path.relative(ROOT, mainPath)}...`);
        execSync(`javac "${mainPath}"`, { 
            cwd: dir, 
            timeout: COMPILE_TIMEOUT,
            stdio: 'pipe'
        });
        
        // Run
        log(`▶️  Running solution...`);
        const output = execSync(`java Main`, { 
            cwd: dir, 
            timeout: COMPILE_TIMEOUT,
            encoding: 'utf8'
        });
        
        console.log(`${colors.green}📤 Output:${colors.reset}`);
        console.log(output);
        
    } catch (error) {
        if (error.code === 'TIMEOUT') {
            logError(`Compilation/execution timed out after ${COMPILE_TIMEOUT}ms`);
        } else {
            logError(`Compilation/execution failed: ${error.message}`);
            if (error.stderr) {
                console.log(`${colors.red}Error details:${colors.reset}`);
                console.log(error.stderr.toString());
            }
        }
    }
}

function getAllDirectories(dirPath, arrayOfDirs = []) {
    if (!fs.existsSync(dirPath)) return arrayOfDirs;
    
    let files = [];
    try { 
        files = fs.readdirSync(dirPath, { withFileTypes: true }); 
    } catch (e) { 
        logWarning(`Cannot read directory: ${dirPath}`);
        return arrayOfDirs; 
    }
    
    arrayOfDirs.push(dirPath);
    files.forEach((file) => {
        if (file.isDirectory() && 
            file.name !== "node_modules" && 
            !file.name.startsWith(".") &&
            file.name !== "target" &&
            file.name !== "build") {
            getAllDirectories(path.join(dirPath, file.name), arrayOfDirs);
        }
    });
    return arrayOfDirs;
}



function processFile(dir, content, filename) {
    const relativeDir = path.relative(ROOT, dir);
    
    // Enhanced method detection with better regex
    const methodRegex = /public\s+(?:static\s+)?([\w<>\[\]?,\s]+)\s+(\w+)\s*\(([^)]*)\)/;
    const match = content.match(methodRegex);

    if (!match) {
        logWarning(`No public method found in ${relativeDir}/${filename}`);
        return false;
    }

    const returnType = match[1].trim();
    const methodName = match[2].trim();
    const paramsRaw = match[3].trim();
    
    if (methodName === "main") {
        logWarning(`Skipping main method in ${relativeDir}/${filename}`);
        return false;
    }

    try {
        const imports = (content.match(/import\s+[\w.]+;/g) || []).join("\n");

        // Enhanced class processing
        let classBody = content
            .replace(/package\s+[\w.]+;/g, "")
            .replace(/import\s+[\w.*]+;/g, "")
            .replace(/\/\/ @lc .*/g, "")
            .replace(/\/\*[\s\S]*?\*\//g, "")
            .replace(/(?:public\s+)?class\s+Solution/, "static class Solution");

        const { paramSetupCode, callArgs } = generateParamsCode(paramsRaw);
        const printCode = generatePrintCode(returnType, methodName, callArgs);
        const helperClasses = buildHelperClasses(content);

        const mainCode = `${imports}
import java.util.*;

public class Main {
    public static void main(String[] args) {
        Solution sol = new Solution();
        System.out.println("========== LeetCode Solution Test ==========");
        System.out.println("Method: ${methodName}");
        System.out.println("Return Type: ${returnType}");
        System.out.println("==========================================");

${paramSetupCode}

${printCode}
    }

    // --- EMBEDDED SOLUTION ---
    ${classBody}

    // --- HELPER CLASSES ---
    ${helperClasses}
}`.trim();

        fs.writeFileSync(path.join(dir, "Main.java"), mainCode);
        logSuccess(`Generated Main.java for ${methodName} in ${relativeDir}`);
        return true;
        
    } catch (error) {
        logError(`Failed to process ${relativeDir}/${filename}: ${error.message}`);
        return false;
    }
}



// Enhanced parameter generation with better type detection
function generateParamsCode(paramsRaw) {
    if (!paramsRaw || paramsRaw.trim() === "") {
        return { paramSetupCode: "        // No parameters required", callArgs: "" };
    }
    
    const params = paramsRaw.split(",").map(p => p.trim()).filter(p => p);
    let setupLines = [];
    let argNames = [];
    
    params.forEach(p => {
        const lastSpaceIdx = p.lastIndexOf(" ");
        if (lastSpaceIdx === -1) return;
        
        const type = p.substring(0, lastSpaceIdx).trim();
        const name = p.substring(lastSpaceIdx + 1).trim();
        
        setupLines.push(`        ${type} ${name} = ${getDummyValue(type)};`);
        argNames.push(name);
    });
    
    return { 
        paramSetupCode: setupLines.join("\n"), 
        callArgs: argNames.join(", ") 
    };
}

// Enhanced dummy value generation
function getDummyValue(type) {
    // Array types
    if (type.includes("int[][]")) return "new int[][]{{1, 2}, {3, 4}}";
    if (type.includes("int[]")) return "new int[]{1, 2, 3}";
    if (type.includes("String[]")) return "new String[]{\"hello\", \"world\"}";
    if (type.includes("char[][]")) return "new char[][]{{'a', 'b'}, {'c', 'd'}}";
    if (type.includes("char[]")) return "new char[]{'a', 'b', 'c'}";
    
    // LeetCode specific types
    if (type.includes("ListNode")) return "ListNode.of(1, 2, 3)";
    if (type.includes("TreeNode")) return "new TreeNode(1, new TreeNode(2), new TreeNode(3))";
    if (type.includes("Node")) return "new Node(1)";
    
    // Generic collections
    if (type.includes("List<Integer>")) return "Arrays.asList(1, 2, 3)";
    if (type.includes("List<String>")) return "Arrays.asList(\"a\", \"b\", \"c\")";
    if (type.includes("List")) return "new ArrayList<>()";
    if (type.includes("Set")) return "new HashSet<>()";
    if (type.includes("Map")) return "new HashMap<>()";
    
    // Primitive types
    if (type === "int" || type === "Integer") return "1";
    if (type === "long" || type === "Long") return "1L";
    if (type === "double" || type === "Double") return "1.0";
    if (type === "float" || type === "Float") return "1.0f";
    if (type === "boolean" || type === "Boolean") return "true";
    if (type === "char" || type === "Character") return "'a'";
    if (type === "String") return "\"hello\"";
    
    return "null";
}

// Enhanced print code generation
function generatePrintCode(returnType, methodName, callArgs) {
    if (returnType === "void") {
        return `        sol.${methodName}(${callArgs});
        System.out.println("✅ Method executed successfully");`;
    }
    
    let printStmt = "result";
    
    // Handle different return types for better output formatting
    if (returnType.includes("int[][]")) {
        printStmt = "Arrays.deepToString(result)";
    } else if (returnType.includes("int[]")) {
        printStmt = "Arrays.toString(result)";
    } else if (returnType.includes("String[]")) {
        printStmt = "Arrays.toString(result)";
    } else if (returnType.includes("char[][]")) {
        printStmt = "Arrays.deepToString(result)";
    } else if (returnType.includes("char[]")) {
        printStmt = "Arrays.toString(result)";
    } else if (returnType.includes("List")) {
        printStmt = "result";
    }
    
    return `        ${returnType} result = sol.${methodName}(${callArgs});
        System.out.println("Result: " + ${printStmt});`;
}

// Enhanced helper class generation with better formatting
function buildHelperClasses(content) {
    let helpers = "";

    if (content.includes("ListNode")) {
        helpers += `
    // LeetCode ListNode helper class
    static class ListNode {
        public int val;
        public ListNode next;
        
        public ListNode() {}
        public ListNode(int val) { this.val = val; }
        public ListNode(int val, ListNode next) { this.val = val; this.next = next; }
        
        // Utility method to create ListNode from array
        public static ListNode of(int... args) {
            if (args.length == 0) return null;
            ListNode head = new ListNode(args[0]);
            ListNode current = head;
            for (int i = 1; i < args.length; i++) {
                current.next = new ListNode(args[i]);
                current = current.next;
            }
            return head;
        }
        
        @Override
        public String toString() {
            return val + (next != null ? " -> " + next : "");
        }
    }
`;
    }

    if (content.includes("TreeNode")) {
        helpers += `
    // LeetCode TreeNode helper class
    static class TreeNode {
        public int val;
        public TreeNode left;
        public TreeNode right;
        
        public TreeNode() {}
        public TreeNode(int val) { this.val = val; }
        public TreeNode(int val, TreeNode left, TreeNode right) {
            this.val = val;
            this.left = left;
            this.right = right;
        }
        
        @Override
        public String toString() {
            return "TreeNode{val=" + val + ", left=" + left + ", right=" + right + "}";
        }
    }
`;
    }

    if (/\bNode\b/.test(content) && !content.includes("TreeNode") && !content.includes("ListNode")) {
        helpers += `
    // LeetCode generic Node helper class
    static class Node {
        public int val;
        public List<Node> children = new ArrayList<>();
        public List<Node> neighbors = new ArrayList<>();
        public Node next;
        public Node random;
        
        public Node() {}
        public Node(int val) { this.val = val; }
        public Node(int val, List<Node> children) { 
            this.val = val; 
            this.children = children; 
        }
    }
`;
    }

    if (content.includes("NestedInteger")) {
        helpers += `
    // LeetCode NestedInteger interface
    interface NestedInteger {
        boolean isInteger();
        Integer getInteger();
        List<NestedInteger> getList();
    }
`;
    }

    return helpers;
}

// Add command line argument processing
if (process.argv.includes('--help') || process.argv.includes('-h')) {
    console.log(`
${colors.cyan}${colors.bright}LeetCode Local Runner v2.0.0${colors.reset}

${colors.yellow}Usage:${colors.reset}
  leetcode-watch [options]

${colors.yellow}Options:${colors.reset}
  --auto-run    Automatically compile and run solutions after generation
  --help, -h    Show this help message
  --version, -v Show version information

${colors.yellow}Examples:${colors.reset}
  leetcode-watch                 # Start file watcher
  leetcode-watch --auto-run      # Watch and auto-execute solutions

${colors.yellow}For more information:${colors.reset}
  https://github.com/Shatakshi-gupta-ggits/leetcode-local-runner
`);
    process.exit(0);
}

if (process.argv.includes('--version') || process.argv.includes('-v')) {
    console.log('leetcode-local-runner v2.0.0');
    process.exit(0);
}
