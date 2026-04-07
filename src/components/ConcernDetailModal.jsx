import { useState } from 'react';
import { useAppContext } from '../hooks/useAppContext';
import { X, Shield, User, Clock, CheckCircle, AlertCircle, MessageSquare, Send, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

const ConcernDetailModal = ({ concern, onClose }) => {
  const { updateConcernStatus, userRole, currentUser, employees } = useAppContext();

  const displaySubmitterName = () => {
    if (concern.isAnonymous) return 'Confidential Submission';
    if (concern.submitterName && concern.submitterName !== 'Unknown User') return concern.submitterName;
    
    // Lookup in employees directory
    const emp = (employees || []).find(e => e.uid === concern.submittedBy || e.id === concern.submittedBy);
    return emp?.name || concern.submitterName || 'Unknown User';
  };
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState('');

  const userRoleLower = String(userRole || "").toLowerCase();
  const isAdmin = userRoleLower === "admin";
  const isHr = userRoleLower.includes("hr");
  const isOwner = concern.submittedBy === currentUser?.uid;
  const isAuthorizedToUpdate = !isOwner && (isAdmin || isHr);

  const statusConfig = {
    open: {
      color: 'bg-orange-100 text-orange-800 border-orange-200',
      icon: AlertCircle,
      label: 'Open'
    },
    in_progress: {
      color: 'bg-blue-100 text-blue-800 border-blue-200',
      icon: Clock,
      label: 'Under Review'
    },
    resolved: {
      color: 'bg-green-100 text-green-800 border-green-200',
      icon: CheckCircle,
      label: 'Resolved'
    }
  };

  const config = statusConfig[concern.status] || statusConfig.open;
  const StatusIcon = config.icon;

  const handleUpdate = async (newStatus) => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await updateConcernStatus(concern.id, newStatus, feedback);
      if (res.success) {
        toast.success(`Concern marked as ${newStatus.replace('_', ' ')}`);
        onClose();
      }
    } catch (error) {
      toast.error(error.message || 'Failed to update status');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateInput) => {
    if (!dateInput) return "N/A";
    const date = dateInput._seconds ? new Date(dateInput._seconds * 1000) : new Date(dateInput);
    return date.toLocaleString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center z-[110] px-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="bg-white rounded-[32px] shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="p-8 border-b border-gray-100 flex justify-between items-start bg-slate-50/50">
          <div className="flex-1">
             <div className="flex items-center gap-3 mb-2">
                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${config.color} flex items-center gap-2`}>
                   <StatusIcon size={12} />
                   {config.label}
                </span>
                {concern.againstHr && (
                  <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border bg-rose-50 text-rose-700 border-rose-100">
                    Escalated to admin
                  </span>
                )}
             </div>
             <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight leading-tight">{concern.title}</h2>
             <div className="flex items-center gap-3 mt-3 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span className="flex items-center gap-1.5">
                   {concern.isAnonymous ? <Shield size={14} className="text-blue-500" /> : <User size={14} />}
                   {displaySubmitterName()}
                </span>
                <span className="w-1 h-1 rounded-full bg-slate-200" />
                <span>{concern.category}</span>
             </div>
          </div>
          <button 
            onClick={onClose}
            className="p-3 hover:bg-white rounded-2xl transition-all text-slate-400 hover:text-slate-600 shadow-sm border border-transparent hover:border-slate-100"
          >
            <X size={20} />
          </button>
        </div>

        {/* content */}
        <div className="p-8 overflow-y-auto space-y-8">
           <div className="space-y-4">
              <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                 <MessageSquare size={14} />
                 Description & Details
              </h4>
              <div className="bg-slate-50/80 rounded-3xl p-6 text-slate-700 text-sm leading-relaxed font-medium border border-slate-100">
                 {concern.description}
              </div>
           </div>

           {/* Feedback/Resolution section */}
           {(concern.resolutionNotes || isAuthorizedToUpdate) && (
              <div className="space-y-4">
                 <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <CheckCircle size={14} />
                    Resolution & Feedback
                 </h4>
                 
                 {concern.resolutionNotes && (
                    <div className="bg-blue-50/50 rounded-3xl p-6 border border-blue-100 border-dashed">
                       <p className="text-slate-700 text-sm italic font-medium leading-relaxed">
                          "{concern.resolutionNotes}"
                       </p>
                       <div className="mt-4 pt-4 border-t border-blue-100/50 flex items-center gap-2 text-[10px] font-black text-blue-500 uppercase tracking-wider">
                          <Clock size={12} />
                          Updated at {formatDate(concern.updatedAt)}
                       </div>
                    </div>
                 )}

                 {isAuthorizedToUpdate && concern.status !== 'resolved' && (
                    <div className="space-y-4 pt-4">
                       <textarea 
                          value={feedback}
                          onChange={(e) => setFeedback(e.target.value)}
                          placeholder="Provide information or status update to the concern creator..."
                          className="w-full bg-slate-50 border-2 border-slate-100 rounded-3xl p-5 text-sm font-medium focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500/30 outline-none transition-all min-h-[120px] resize-none"
                       />
                       
                       <div className="flex gap-3">
                          {concern.status === 'open' && (
                             <button
                                onClick={() => handleUpdate('in_progress')}
                                disabled={loading}
                                className="flex-1 bg-slate-800 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest hover:bg-slate-900 transition-all flex items-center justify-center gap-2 shadow-xl shadow-slate-100"
                             >
                                <Clock size={16} />
                                {loading ? 'UPDATING...' : 'Mark as Under Review'}
                             </button>
                          )}
                          <button
                             onClick={() => handleUpdate('resolved')}
                             disabled={loading}
                             className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-600 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest hover:shadow-emerald-200/50 transition-all flex items-center justify-center gap-2 shadow-xl shadow-emerald-100"
                          >
                             <CheckCircle size={16} />
                             {loading ? 'RESOLVING...' : 'Mark as Resolved'}
                          </button>
                       </div>
                    </div>
                 )}
              </div>
           )}

           <div className="pt-4 border-t border-slate-50 flex justify-between items-center text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">
              <span>Reference ID: {concern.id}</span>
              <span>Submitted {formatDate(concern.createdAt)}</span>
           </div>
        </div>
      </motion.div>
    </div>
  );
};

export default ConcernDetailModal;
