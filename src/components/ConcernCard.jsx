import { useAppContext } from '../hooks/useAppContext';
import { Trash2, Shield, User, Clock, CheckCircle, AlertCircle, MessageSquare } from 'lucide-react';
import { toast } from 'sonner';

const ConcernCard = ({ concern, isOwner = false, onOpen }) => {
  const { cancelConcern, userRole, employees } = useAppContext();

  const displaySubmitterName = () => {
    if (concern.isAnonymous) return 'Confidential';
    if (concern.submitterName && concern.submitterName !== 'Unknown User') return concern.submitterName;
    
    // Lookup in employees directory
    const emp = (employees || []).find(e => e.uid === concern.submittedBy || e.id === concern.submittedBy);
    return emp?.name || concern.submitterName || 'Unknown User';
  };

  const handleCancel = (e) => {
    e.stopPropagation(); // Don't open the modal when clicking delete
    if (!window.confirm('Are you sure you want to cancel this concern? This action cannot be undone.')) return;
    
    try {
      cancelConcern(concern.id).then(res => {
        if (res.success) toast.success("Concern cancelled successfully");
        else toast.error(res.error || "Failed to cancel");
      });
    } catch (error) {
      toast.error('Failed to cancel');
    }
  };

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

  const formatDate = (dateInput) => {
    if (!dateInput) return "N/A";
    const date = dateInput._seconds ? new Date(dateInput._seconds * 1000) : new Date(dateInput);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div 
      onClick={() => onOpen(concern)}
      className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 hover:shadow-xl hover:border-blue-200 transition-all group/card cursor-pointer active:scale-[0.98] relative overflow-hidden"
    >
      <div className="absolute top-0 right-0 p-4 opacity-0 group-hover/card:opacity-100 transition-all translate-x-2 group-hover/card:translate-x-0">
         <ArrowRight size={18} className="text-blue-500" />
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
             <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${config.color} flex items-center gap-1.5`}>
               <StatusIcon size={10} />
               {config.label}
             </span>
             {concern.againstHr && (
               <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border bg-rose-50 text-rose-700 border-rose-100">
                 Escalated
               </span>
             )}
             {concern.resolutionNotes && (
               <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border bg-blue-50 text-blue-700 border-blue-100 flex items-center gap-1">
                 <MessageSquare size={10} />
                 Has Feedback
               </span>
             )}
          </div>
          <h3 className="font-bold text-slate-800 text-[15px] leading-snug group-hover/card:text-blue-900 transition-colors uppercase tracking-tight">{concern.title}</h3>
          <div className="flex items-center gap-3 mt-2">
            <div className="flex items-center gap-1.5 text-[10px] font-black text-slate-400 uppercase tracking-widest">
               {concern.isAnonymous ? <Shield size={12} className="text-blue-500" /> : <User size={12} />}
               {displaySubmitterName()}
            </div>
            <div className="w-1 h-1 rounded-full bg-slate-200" />
            <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
               {concern.category}
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-2 self-end sm:self-start z-10">
             {isOwner && concern.status === 'open' && (
                <button
                  onClick={handleCancel}
                  className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-all border border-transparent hover:border-rose-100"
                  title="Cancel Concern"
                >
                  <Trash2 size={18} />
                </button>
             )}
        </div>
      </div>

      <div className="relative">
        <p className="text-slate-500 text-[13px] leading-relaxed mb-4 font-medium line-clamp-2">
          {concern.description}
        </p>
      </div>

      <div className="pt-4 border-t border-slate-50 flex justify-between items-center text-[9px] font-black text-slate-300 uppercase tracking-[0.2em]">
        <div className="flex items-center gap-1.5">
          <Clock size={10} />
          Submitted {formatDate(concern.createdAt)}
        </div>
        
        {concern.resolvedAt && (
          <div className="text-emerald-500 flex items-center gap-1">
            <CheckCircle size={10} />
            Resolved {formatDate(concern.resolvedAt)}
          </div>
        )}
      </div>
    </div>
  );
};

const ArrowRight = ({ size, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M5 12h14M12 5l7 7-7 7" />
  </svg>
);

export default ConcernCard;
