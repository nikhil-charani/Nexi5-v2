
const {db} = require('./config/firebase.js');

async function run() {
    const isAdmin = true;
    const isHr = false;

    const snapshot = await db.collection('concerns').where('isDeleted', '==', false).get();
    const data = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
    
    console.log('Total data:', data.length);
    
    let filtered = data.filter(c => {
      const tRole = String(c.targetRole || c.assignedTo || '').toLowerCase().trim();
      const isAgainstHr = c.againstHr === true || String(c.againstHr).toLowerCase() === 'true';
      
      console.log('Testing', c.id, 'tRole:', tRole, 'isAgainstHr:', isAgainstHr);
      
      if (isAdmin) {
        return tRole === 'admin' || isAgainstHr;
      } 
      return false;
    });

    console.log('Filtered (Admin view):', filtered.length);
}
run();

