import { useState, useEffect, useCallback } from 'react';
import { useAppContext } from '../hooks/useAppContext';
import RaiseConcernModal from '../components/RaiseConcernModal';
import ConcernDetailModal from '../components/ConcernDetailModal';
import ConcernCard from '../components/ConcernCard';
import {
  Shield, AlertTriangle, Clock, CheckCircle,
  Info, Filter, Plus, Inbox, History, Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

// ── Helpers ──────────────────────────────────────────────────────────────────
const sortByDate = (arr) =>
  [...arr].sort((a, b) => {
    const toMs = (v) => v?.toDate ? v.toDate().getTime() : new Date(v).getTime();
    return toMs(b.createdAt) - toMs(a.createdAt);
  });

const isAdminAuthorized = (c) => {
  const tRole = String(c.targetRole || c.assignedTo || '').toLowerCase().trim();
  const againstHr = c.againstHr === true || String(c.againstHr) === 'true';
  return tRole === 'admin' || againstHr;
};

const isHrAuthorized = (c) => {
  const tRole = String(c.targetRole || c.assignedTo || '').toLowerCase().trim();
  const againstHr = c.againstHr === true || String(c.againstHr) === 'true';
  return tRole === 'hr' && !againstHr;
};

// ── Component ─────────────────────────────────────────────────────────────────
const Grievances = () => {
  const { currentUser, userRole } = useAppContext();

  // ── Role detection ──────────────────────────────────────────────────────────
  const roleLower = String(userRole || '').toLowerCase();
  const isAdmin = roleLower === 'admin' || roleLower.includes('admin');
  const isHr    = roleLower.includes('hr');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedConcern, setSelectedConcern] = useState(null);
  const [activeTab, setActiveTab] = useState(isAdmin ? 'inbox' : 'all');
  const [loading, setLoading] = useState(true);

  const [myData, setMyData]             = useState([]);
  const [inboxData, setInboxData]       = useState([]);
  const [adminInboxData, setAdminInboxData] = useState([]);
  const [stats, setStats]               = useState({ open: 0, in_progress: 0, resolved: 0, total: 0 });

  // Safety trigger: ensure Admin is locked to inbox if role loads late
  useEffect(() => {
    if (isAdmin && activeTab !== 'inbox') setActiveTab('inbox');
  }, [isAdmin, activeTab]);

  // ── Data fetcher (raw fetch — bypasses API-helper layer completely) ──────────
  const fetchAll = useCallback(async () => {
    const token = currentUser?.token;
    if (!token) {
      return;
    }

    const headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };

    try {
      // Admins fetch from their dedicated endpoint to prevent any HR crossover drops
      const fetchPaths = [
        fetch(`${API_BASE}/concerns/my-concerns`, { headers }).then(r => r.json()),
        fetch(`${API_BASE}/concerns/stats`,       { headers }).then(r => r.json())
      ];

      if (isAdmin) {
        fetchPaths.push(fetch(`${API_BASE}/concerns/admin-inbox`, { headers }).then(r => r.json()));
      } else {
        fetchPaths.push(fetch(`${API_BASE}/concerns/inbox`, { headers }).then(r => r.json()));
      }

      const results = await Promise.allSettled(fetchPaths);
      const [myRes, statsRes, inboxRes] = results;

      if (myRes.status === 'fulfilled' && myRes.value.success)
        setMyData(myRes.value.data || []);
      
      if (statsRes.status === 'fulfilled' && statsRes.value.success)
        setStats(statsRes.value.data || stats);

      if (inboxRes?.status === 'fulfilled' && inboxRes.value.success) {
        if (isAdmin) setAdminInboxData(inboxRes.value.data || []);
        else setInboxData(inboxRes.value.data || []);
      }

    } catch (e) {
      console.error('[Grievances] critical fetch error:', e);
    } finally {
      setLoading(false);
    }
  }, [currentUser?.token, isAdmin, stats]);

  useEffect(() => {
    fetchAll();
    // Removed 30s auto-polling to save Firebase Quota limits
  }, [fetchAll]);

  // ── Derived lists ────────────────────────────────────────────────────────────
  // Inbox tab: purely what the backend returned (already RBAC-filtered server-side)
  const inboxFiltered = isAdmin 
    ? adminInboxData 
    : (isHr ? inboxData.filter(isHrAuthorized) : []);

  // All Records: inbox + Admin/HR's OWN authorized-domain concerns
  const myAuthorized = isAdmin 
    ? myData.filter(isAdminAuthorized)
    : (isHr ? myData.filter(isHrAuthorized) : []);

  const allMap    = new Map([...inboxFiltered, ...myAuthorized].map(c => [c.id, c]));
  const allRecords = (isAdmin || isHr)
    ? sortByDate(Array.from(allMap.values()))
    : sortByDate(myData);

  const displayConcerns =
    activeTab === 'my'    ? sortByDate(myData) :
    activeTab === 'inbox' ? sortByDate(inboxFiltered) :
    allRecords;

  // ── Animation ────────────────────────────────────────────────────────────────
  const container = {
    hidden:  { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
  };
  const item = {
    hidden:  { y: 20, opacity: 0 },
    visible: { y: 0,  opacity: 1 },
  };

  const STAT_CARDS = [
    { label: 'Open',         value: stats.open,        icon: AlertTriangle, gradient: 'from-orange-400 to-rose-500'   },
    { label: 'In Progress',  value: stats.in_progress, icon: Clock,         gradient: 'from-blue-500 to-indigo-600'   },
    { label: 'Resolved',     value: stats.resolved,    icon: CheckCircle,   gradient: 'from-emerald-400 to-teal-500'  },
    { label: 'Total Volume', value: stats.total,       icon: Activity,      gradient: 'from-slate-600 to-slate-800'   },
  ];

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
        <div>
          <div className="flex items-center gap-3 mb-1 text-primary">
            <Shield size={24} className="shrink-0" />
            <h1 className="text-2xl font-bold tracking-tight text-textPrimary">
              Grievances &amp; Concerns
            </h1>
          </div>
          <p className="text-textSecondary text-sm font-medium">
            Confidential platform to raise and resolve workplace issues.
          </p>
        </div>

        {!isAdmin && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 px-6 py-3 rounded-xl text-white text-sm font-bold shadow-sm bg-gradient-to-r from-[#0f4184] to-[#0b3166] hover:opacity-90 transition-all shrink-0"
          >
            <Plus size={18} />
            Raise a Concern
          </button>
        )}
      </div>

      {/* ── Info banner ── */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-sky-50/50 border border-sky-100/50 rounded-2xl p-5 flex items-start gap-4 shadow-sm"
      >
        <div className="bg-white p-2 rounded-xl text-sky-500 shadow-sm border border-sky-50 self-start">
          <Info size={18} />
        </div>
        <div>
          <h3 className="font-bold text-sky-800 text-[13px] uppercase tracking-wider">
            Auto-Routing &amp; Privacy Protection
          </h3>
          <p className="text-sky-700/80 text-xs mt-1.5 leading-relaxed font-medium">
            Concerns are automatically routed to HR or Administration based on roles and content.
            Anonymity is strictly enforced.
          </p>
        </div>
      </motion.div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
        {STAT_CARDS.map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            whileHover={{ y: -4, scale: 1.02 }}
            className="bg-white p-6 rounded-2xl border border-gray-100 flex items-center gap-5 cursor-default shadow-sm hover:shadow-md transition-all"
          >
            <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${s.gradient} flex items-center justify-center shrink-0 shadow-lg`}>
              <s.icon size={24} className="text-white" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-textSecondary uppercase tracking-widest leading-none">
                {s.label}
              </p>
              <div className="flex items-baseline gap-1.5 mt-2 leading-none">
                <span className="text-2xl font-bold text-textPrimary">{s.value ?? 0}</span>
                <span className="text-[11px] font-bold text-textSecondary">concerns</span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ── Tab bar + list ── */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-2">
          <div className="flex items-center gap-1 bg-slate-100 p-1.5 rounded-2xl">
            {!isAdmin && (
              <>
                <TabBtn active={activeTab === 'all'}   onClick={() => setActiveTab('all')}   label="All Records"    Icon={History}  />
                <TabBtn active={activeTab === 'my'}    onClick={() => setActiveTab('my')}    label="My Submissions" Icon={Activity} />
              </>
            )}
            {(isAdmin || isHr) && (
              <TabBtn active={activeTab === 'inbox'} onClick={() => setActiveTab('inbox')} label="Inbox" Icon={Inbox} />
            )}
          </div>
          <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-wider pr-2">
            <Filter size={12} />
            Displaying {loading ? '…' : displayConcerns.length} Items
          </div>
        </div>

        <motion.div
          variants={container}
          initial="hidden"
          animate="visible"
          className="space-y-4 min-h-[300px]"
        >
          {loading ? (
            <div className="bg-white rounded-[32px] p-20 text-center border-2 border-dashed border-slate-100">
              <div className="w-20 h-20 bg-slate-50 rounded-3xl flex items-center justify-center mx-auto mb-6 animate-pulse">
                <Shield className="text-slate-200" size={40} />
              </div>
              <h3 className="text-xl font-bold text-slate-400 uppercase tracking-tight">Loading…</h3>
            </div>
          ) : displayConcerns.length === 0 ? (
            <div className="bg-white rounded-[32px] p-20 text-center border-2 border-dashed border-slate-100">
              <div className="w-20 h-20 bg-slate-50 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Shield className="text-slate-200" size={40} />
              </div>
              <h3 className="text-xl font-bold text-slate-400 uppercase tracking-tight">No Active Concerns</h3>
              <p className="text-slate-300 text-sm font-medium mt-1">
                Raise a concern or use the filters above to browse history.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {displayConcerns.map(concern => (
                <motion.div key={concern.id} variants={item}>
                  <ConcernCard
                    concern={concern}
                    isOwner={concern.submittedBy === currentUser?.uid}
                    onOpen={setSelectedConcern}
                  />
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </div>

      {/* ── Modals ── */}
      <AnimatePresence>
        {isModalOpen && (
          <RaiseConcernModal onClose={() => { setIsModalOpen(false); fetchAll(); }} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedConcern && (
          <ConcernDetailModal
            concern={selectedConcern}
            onClose={() => { setSelectedConcern(null); fetchAll(); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

// ── Tab button ─────────────────────────────────────────────────────────────────
const TabBtn = ({ active, onClick, label, Icon }) => (
  <button
    onClick={onClick}
    className={`
      flex items-center gap-2.5 px-6 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all
      ${active
        ? 'bg-white text-[#0f4184] shadow-sm'
        : 'text-textSecondary hover:text-textPrimary hover:bg-white/50'
      }
    `}
  >
    <Icon size={13} />
    {label}
  </button>
);

export default Grievances;
