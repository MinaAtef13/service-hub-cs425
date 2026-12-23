// Runs every suite, or the suites of one student: node run-all.js [S1|S2|S3|S4]
// Suites run one after another: a second Chrome at the same time makes both slower and delays closing them.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const students = process.argv[2] ? [process.argv[2]] : ['S1', 'S2', 'S3', 'S4'];
for (const student of students) {
  for (const file of fs.readdirSync(path.join(__dirname, 'tests', student))) {
    const { status } = spawnSync(process.execPath, [path.join('tests', student, file)], { cwd: __dirname, stdio: 'inherit' });
    if (status !== 0) process.exitCode = 1;
  }
}
