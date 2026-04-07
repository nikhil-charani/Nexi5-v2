const fs = require('fs');
const lines = fs.readFileSync('src/layouts/DashboardLayout.jsx', 'utf-8').split('\n');

const startIdx = lines.findIndex(l => l.startsWith('const SidebarContent = ({'));
const endIdx = lines.findIndex((l, i) => i > startIdx && l.startsWith('  return <div className="flex h-screen'));

console.log('Found:', startIdx, endIdx);

if (startIdx > -1 && endIdx > -1) {
    const sidebar = lines.slice(startIdx, endIdx - 1);
    
    // remove sidebar from original position
    lines.splice(startIdx, (endIdx - 1) - startIdx);
    
    // find DashboardLayout
    const dIdx = lines.findIndex(l => l.startsWith('function DashboardLayout() {'));
    
    // insert sidebar before DashboardLayout
    lines.splice(dIdx, 0, ...sidebar, '');
    
    fs.writeFileSync('src/layouts/DashboardLayout.jsx', lines.join('\n'));
    console.log('Success');
} else {
    console.log('Failed to find boundaries');
}
