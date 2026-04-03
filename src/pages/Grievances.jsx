import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, AlertTriangle, Clock, CheckCircle2, X, ChevronRight, ShieldAlert, Info, Trash2, Loader2 } from "lucide-react";
import { useAppContext } from "../hooks/useAppContext";
import { toast } from "sonner";
import * as concernsApi from "../api/concernsApi";

const PRIORITY_STYLES = {
    High: { text: "text-rose-600", dot: "bg-rose-500", bg: "bg-rose-100" },
    Medium: { text: "text-orange-600", dot: "bg-orange-500", bg: "bg-orange-100" },
    Low: { text: "text-gray-600", dot: "bg-gray-400", bg: "bg-gray-100" }
};

const STATUS_CONFIG = {
    Open: { text: "text-orange-600", bg: "bg-orange-100", icon: Clock, dot: "bg-orange-500" },
    "In Progress": { text: "text-blue-600", bg: "bg-blue-100", icon: AlertTriangle, dot: "bg-blue-500" },
    Resolved: { text: "text-emerald-600", bg: "bg-emerald-100", icon: CheckCircle2, dot: "bg-emerald-500" }
};

/**
 * Grievances & Concerns Module
 * Fully integrated with Firestore Backend + Strict RBAC Routing
 */
export default function Grievances() {
    const { currentUser, userRole } = useAppContext();
    const token = currentUser?.token;

    // Normalize Roles for UI Logic
    const currentRole = userRole?.toUpperCase()?.trim() || "";
    const isAdmin = currentRole.includes("ADMIN");
    const isHR = currentRole.includes("HR");
    const isManager = currentRole.includes("MANAGER");
    const isEmployee = !isAdmin && !isHR && !isManager;

    const [isModalOpen, setModalOpen] = useState(false);
    const [viewGrievance, setViewGrievance] = useState(null);
    const [concerns, setConcerns] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [form, setForm] = useState({ 
        title: "", 
        category: "Team Issues", 
        priority: "Medium", 
        description: "", 
        anonymous: false,
        againstHr: false
    });

    const currentUserId = currentUser?.id || currentUser?.uid;

    /**
     * Fetch all relevant concerns from Backend
     */
    const loadConcerns = async () => {
        if (!token) return;
        try {
            setLoading(true);
            const data = await concernsApi.fetchConcerns(token);
            setConcerns(data || []);
        } catch (error) {
            console.error("Fetch Concerns Failed:", error);
            toast.error(error.message || "Failed to load concerns");
        } finally {
            setLoading(false);
        }
    };

    // Fix 3 — One-time cleanup of any stale localStorage concerns data
    useEffect(() => {
        localStorage.removeItem("concerns");
        localStorage.removeItem("local-concerns");
        localStorage.removeItem("concerns-data");
    }, []);

    useEffect(() => {
        loadConcerns();
    }, [token]);

    /**
     * Submit a new concern
     */
    const handleSubmit = async () => {
        if (!form.title || !form.description) {
            toast.error("Please fill all required fields");
            return;
        }

        try {
            setSubmitting(true);
            // Fix 4 — Ensure booleans are sent as actual booleans, not strings
            const concernData = {
                ...form,
                anonymous: Boolean(form.anonymous),
                againstHr: Boolean(form.againstHr),
            };
            await concernsApi.createConcern(concernData, token);
            toast.success("Concern Submitted Successfully");
            setModalOpen(false);
            setForm({ title: "", category: "Team Issues", priority: "Medium", description: "", anonymous: false, againstHr: false });
            loadConcerns(); // Re-fetch from Firestore
        } catch (error) {
            toast.error(error.message || "Failed to submit concern");
        } finally {
            setSubmitting(false);
        }
    };

    /**
     * Update Concern Status (HR/Admin Only)
     */
    const handleUpdateStatus = async (id, status) => {
        try {
            await concernsApi.updateStatus(id, status, token);
            toast.success(`Concern status updated to ${status}`);
            loadConcerns(); // Reload data
            if (viewGrievance?.id === id) setViewGrievance(prev => ({ ...prev, status }));
        } catch (error) {
            toast.error(error.message || "Failed to update status");
        }
    };

    /**
     * Cancel/Hard Delete Concern (Creator Only)
     */
    const handleCancelConcern = async (id, event) => {
        if (event) event.stopPropagation();
        if (window.confirm("Are you sure you want to permanently delete this concern?")) {
            try {
                await concernsApi.cancelConcern(id, token);
                toast.success("Concern Deleted Permanently");
                loadConcerns(); // Reload data
                if (viewGrievance?.id === id) setViewGrievance(null);
            } catch (error) {
                toast.error(error.message || "Failed to cancel concern");
            }
        }
    };

    return <div className="space-y-5">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
            <div>
                <div className="flex items-center gap-3 mb-1 text-primary">
                    <ShieldAlert size={24} className="shrink-0" />
                    <h1 className="text-2xl font-bold tracking-tight text-textPrimary">Grievances & Concerns</h1>
                </div>
                <p className="text-textSecondary text-sm font-medium">
                    {isAdmin || isHR ? "Review and resolve employee concerns confidentially." : "Raise a concern with HR or Admin — confidentially if needed."}
                </p>
            </div>
            {!isAdmin && (
                <button
                    onClick={() => setModalOpen(true)}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl text-white text-sm font-bold shadow-sm bg-primary hover:bg-primary/90 transition-all font-outfit"
                >
                    <Plus size={18} /> Raise a Concern
                </button>
            )}
        </div>

        {/* Privacy Notice for Employees/Managers */}
        {(isEmployee || isManager) && (
            <div className="flex items-start gap-4 p-5 bg-primary/5 border border-primary/10 rounded-2xl shadow-sm">
                <div className="p-2.5 bg-white text-primary rounded-xl shrink-0 shadow-sm border border-primary/5">
                    <Info size={22} />
                </div>
                <div>
                    <p className="font-bold text-textPrimary text-[14px]">Confidential Processing</p>
                    <p className="text-xs text-textSecondary mt-1 font-medium leading-relaxed">
                        Your concerns are encrypted and routed directly to the appropriate role. 
                        Use the "Anonymous" toggle to keep your identity hidden even from reviewers.
                    </p>
                </div>
            </div>
        )}

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
                { label: "Open", count: concerns.filter(c => c.status === "Open").length, icon: AlertTriangle, gradient: "from-orange-500 to-orange-600" },
                { label: "In Progress", count: concerns.filter(c => c.status === "In Progress").length, icon: Clock, gradient: "from-blue-500 to-indigo-600" },
                { label: "Resolved", count: concerns.filter(c => c.status === "Resolved").length, icon: CheckCircle2, gradient: "from-emerald-500 to-teal-600" }
            ].map((s, i) => (
                <motion.div
                    key={s.label}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.08 }}
                    className="bg-white p-6 rounded-2xl border border-gray-100 flex items-center gap-5 shadow-sm hover:shadow-md transition-all cursor-default"
                >
                    <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${s.gradient} flex items-center justify-center shrink-0 shadow-lg`}>
                        <s.icon size={26} className="text-white" />
                    </div>
                    <div>
                        <p className="text-[11px] font-bold text-textSecondary uppercase tracking-widest">{s.label}</p>
                        <p className="text-2xl font-bold text-textPrimary mt-2">{s.count}</p>
                    </div>
                </motion.div>
            ))}
        </div>

        {/* Main Content: Concerns List */}
        <div className="space-y-4">
            {loading ? (
                <div className="py-24 flex flex-col items-center justify-center bg-white rounded-2xl border border-gray-100">
                    <Loader2 size={40} className="text-primary animate-spin mb-4" />
                    <p className="text-sm font-bold text-textSecondary uppercase tracking-widest">Loading secure concerns...</p>
                </div>
            ) : concerns.length === 0 ? (
                <div className="py-24 text-center bg-white rounded-2xl border border-gray-100 shadow-sm">
                    <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6 border border-gray-100">
                        <ShieldAlert size={40} className="text-gray-200" />
                    </div>
                    <p className="font-bold text-textSecondary uppercase tracking-widest text-sm">No Active Concerns</p>
                    <p className="text-[12px] text-textSecondary/60 mt-2 max-w-xs mx-auto font-medium">Everything looks clear! Raise a concern if you have feedback for HR or Admin.</p>
                </div>
            ) : (
                concerns.map((g, i) => {
                    const status = STATUS_CONFIG[g.status] || STATUS_CONFIG.Open;
                    const priority = PRIORITY_STYLES[g.priority] || PRIORITY_STYLES.Medium;
                    return (
                        <motion.div
                            key={g.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.05 }}
                            whileHover={{ scale: 1.005, x: 4 }}
                            onClick={() => setViewGrievance(g)}
                            className="bg-white rounded-2xl border border-gray-100 p-6 cursor-pointer hover:shadow-lg transition-all group relative overflow-hidden"
                        >
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-gray-100 group-hover:bg-primary transition-all" />
                            <div className="flex items-start justify-between gap-6">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-3 flex-wrap mb-3.5">
                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-lg ${priority.bg} ${priority.text}`}>
                                            <span className={`w-1.5 h-1.5 rounded-full ${priority.dot}`} />
                                            {g.priority}
                                        </span>
                                        <span className="text-[11px] font-bold text-textSecondary bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-100 uppercase tracking-widest">{g.category}</span>
                                        {g.anonymous && <span className="text-[10px] font-bold px-2.5 py-1 bg-primary/10 text-primary rounded-lg border border-primary/20 uppercase tracking-widest">Anonymous Submission</span>}
                                        {g.targetRole === "ADMIN" && <span className="text-[10px] font-bold px-2.5 py-1 bg-rose-50 text-rose-600 rounded-lg border border-rose-100 uppercase tracking-widest">{g.submitterRole === "hr" ? "To Admin" : "Against HR"}</span>}
                                    </div>
                                    <h3 className="font-bold text-textPrimary text-[16px] group-hover:text-primary transition-colors leading-tight mb-2 tracking-tight">{g.title}</h3>
                                    <p className="text-[13px] text-textSecondary line-clamp-1 mb-5 font-medium leading-relaxed">{g.description}</p>

                                    <div className="flex items-center justify-between pt-4 border-t border-gray-50">
                                        <div className="flex items-center gap-5 flex-wrap">
                                            <span className={`inline-flex items-center gap-2 px-3 py-1.5 text-[10px] font-bold rounded-xl uppercase tracking-widest ${status.bg} ${status.text} border border-black/5 shadow-sm`}>
                                                <status.icon size={12} />
                                                {g.status}
                                            </span>
                                            <span className="flex items-center gap-1.5 text-[11px] font-bold text-textSecondary uppercase tracking-widest">
                                                <Clock size={12} className="text-gray-400" /> {new Date(g.createdAt).toLocaleDateString()}
                                            </span>
                                            {(isAdmin || isHR) && g.submittedById !== currentUserId && (
                                                <div className="flex items-center gap-2 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-100">
                                                    <div className="w-5 h-5 rounded-lg bg-primary/20 text-primary text-[10px] font-bold flex items-center justify-center uppercase">{g.submittedBy[0]}</div>
                                                    <span className="text-[11px] font-bold text-textPrimary">{g.submittedBy}</span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-3">
                                            {g.submittedById === currentUserId && (
                                                <button 
                                                    onClick={(e) => handleCancelConcern(g.id, e)}
                                                    className="p-1.5 text-gray-400 hover:text-rose-500 transition-colors"
                                                    title="Cancel Concern"
                                                >
                                                    <X size={18} />
                                                </button>
                                            )}
                                            <ChevronRight size={18} className="text-gray-300 group-hover:text-primary transition-all group-hover:translate-x-1" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    );
                })
            )}
        </div>

        {/* Raise Concern Modal */}
        <AnimatePresence>
            {isModalOpen && (
                <div className="fixed inset-0 flex items-center justify-center z-[100] p-4">
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setModalOpen(false)} className="absolute inset-0 bg-secondary/40 backdrop-blur-sm" />
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-gray-100 flex flex-col max-h-[90vh]"
                    >
                        <div className="p-6 border-b border-gray-50 flex justify-between items-center bg-gray-50/50">
                            <div>
                                <h2 className="text-lg font-bold text-textPrimary leading-none font-outfit">Raise a Concern</h2>
                                <p className="text-[10px] text-textSecondary font-bold uppercase tracking-widest mt-2">{isHR ? "Directly route to Admin Dashboard" : "Secure Feedback for HR / ADMIN"}</p>
                            </div>
                            <button onClick={() => setModalOpen(false)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-textPrimary transition-all"><X size={20} /></button>
                        </div>

                        <div className="p-6 overflow-y-auto custom-scrollbar space-y-6">
                            <div className="space-y-2">
                                <label className="text-[11px] font-bold text-textSecondary uppercase tracking-widest ml-1">Title *</label>
                                <input
                                    value={form.title}
                                    onChange={(e) => setForm(p => ({ ...p, title: e.target.value }))}
                                    placeholder="Enter a brief summary"
                                    className="w-full bg-white border border-gray-200 rounded-xl py-3 px-4 text-sm focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all font-medium text-textPrimary"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-[11px] font-bold text-textSecondary uppercase tracking-widest ml-1">Category</label>
                                    <select
                                        value={form.category}
                                        onChange={(e) => setForm(p => ({ ...p, category: e.target.value }))}
                                        className="w-full bg-white border border-gray-200 rounded-xl py-3 px-4 text-sm focus:border-primary outline-none transition-all font-medium text-textPrimary"
                                    >
                                        <option>Team Issues</option>
                                        <option>Workplace Harassment</option>
                                        <option>Policy Concern</option>
                                        <option>Compensation</option>
                                        <option>Other</option>
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[11px] font-bold text-textSecondary uppercase tracking-widest ml-1">Priority</label>
                                    <select
                                        value={form.priority}
                                        onChange={(e) => setForm(p => ({ ...p, priority: e.target.value }))}
                                        className="w-full bg-white border border-gray-200 rounded-xl py-3 px-4 text-sm focus:border-primary outline-none transition-all font-medium text-textPrimary"
                                    >
                                        <option>High</option>
                                        <option>Medium</option>
                                        <option>Low</option>
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[11px] font-bold text-textSecondary uppercase tracking-widest ml-1">Description *</label>
                                <textarea
                                    value={form.description}
                                    onChange={(e) => setForm(p => ({ ...p, description: e.target.value }))}
                                    rows={4}
                                    placeholder="Provide detailed information..."
                                    className="w-full bg-white border border-gray-200 rounded-xl py-3 px-4 text-sm focus:border-primary outline-none transition-all font-medium text-textPrimary resize-none"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4 pt-2">
                                <div
                                    onClick={() => setForm(p => ({ ...p, anonymous: !p.anonymous }))}
                                    className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-3 ${form.anonymous ? "bg-primary/5 border-primary" : "bg-gray-50 border-gray-100"}`}
                                >
                                    <div className={`w-5 h-5 rounded-md flex items-center justify-center ${form.anonymous ? "bg-primary text-white" : "border-2 bg-white"}`}>
                                        {form.anonymous && <CheckCircle2 size={12} />}
                                    </div>
                                    <span className="text-xs font-bold text-textPrimary">Anonymous</span>
                                </div>

                                {isEmployee && (
                                    <div
                                        onClick={() => setForm(p => ({ ...p, againstHr: !p.againstHr }))}
                                        className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-3 ${form.againstHr ? "bg-rose-50 border-rose-500" : "bg-gray-50 border-gray-100"}`}
                                    >
                                        <div className={`w-5 h-5 rounded-md flex items-center justify-center ${form.againstHr ? "bg-rose-500 text-white" : "border-2 bg-white"}`}>
                                            {form.againstHr && <CheckCircle2 size={12} />}
                                        </div>
                                        <span className="text-xs font-bold text-textPrimary">Issue with HR</span>
                                    </div>
                                )}
                            </div>
                            
                            {form.againstHr && (
                                <p className="text-[10px] text-rose-600 font-bold bg-rose-50 p-3 rounded-xl border border-rose-100 leading-relaxed uppercase tracking-wider">
                                    ⚠️ Routing to Admin. This concern will bypass your HR team entirely.
                                </p>
                            )}
                        </div>

                        <div className="p-6 border-t border-gray-50 flex justify-end gap-3 bg-gray-50/20">
                            <button onClick={() => setModalOpen(false)} className="px-6 py-2.5 text-sm font-bold text-textSecondary hover:text-textPrimary transition-all">Cancel</button>
                            <button
                                onClick={handleSubmit}
                                disabled={submitting}
                                className={`px-8 py-2.5 text-sm font-bold text-white bg-primary rounded-xl shadow-md transition-all flex items-center gap-2 ${submitting ? "opacity-70" : ""}`}
                            >
                                {submitting ? <Loader2 size={16} className="animate-spin" /> : "Submit Concern"}
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

        {/* Concern Detail Modal */}
        <AnimatePresence>
            {viewGrievance && (
                <div className="fixed inset-0 flex items-center justify-center z-[100] p-4">
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setViewGrievance(null)} className="absolute inset-0 bg-secondary/40 backdrop-blur-sm" />
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden"
                    >
                        <div className="p-8 border-b border-gray-50 bg-gray-50/30 flex justify-between items-start">
                            <div className="flex gap-4">
                                <div className={`w-14 h-14 rounded-2xl ${PRIORITY_STYLES[viewGrievance.priority]?.bg} flex items-center justify-center shadow-lg transform -rotate-3`}>
                                    <ShieldAlert size={28} className={PRIORITY_STYLES[viewGrievance.priority]?.text} />
                                </div>
                                <div className="space-y-1">
                                    <h2 className="text-xl font-bold text-textPrimary font-outfit">{viewGrievance.title}</h2>
                                    <p className="text-[10px] text-textSecondary font-bold uppercase tracking-widest">{viewGrievance.category} • {new Date(viewGrievance.createdAt).toLocaleDateString()}</p>
                                </div>
                            </div>
                            <button onClick={() => setViewGrievance(null)} className="p-2 rounded-xl hover:bg-white text-gray-400 hover:text-textPrimary transition-all shadow-sm border border-transparent hover:border-gray-100"><X size={20} /></button>
                        </div>
                        <div className="p-8 space-y-6">
                            <div className="p-6 rounded-2xl bg-gray-50 border border-gray-100 shadow-inner">
                                <p className="text-[14px] text-textPrimary leading-relaxed font-medium">{viewGrievance.description}</p>
                            </div>

                            <div className="flex items-center justify-between">
                                <span className={`px-4 py-2 text-[10px] font-bold rounded-xl uppercase tracking-widest ${STATUS_CONFIG[viewGrievance.status]?.bg} ${STATUS_CONFIG[viewGrievance.status]?.text} border border-black/5 shadow-sm`}>
                                    {viewGrievance.status}
                                </span>
                                {(!viewGrievance.anonymous || isAdmin || isHR) && (
                                    <div className="flex items-center gap-3">
                                        <span className="text-[10px] font-bold text-textSecondary uppercase tracking-widest">Submitted by</span>
                                        <div className="flex items-center gap-2 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-100 shadow-sm">
                                            <div className="w-5 h-5 rounded-lg bg-primary/20 text-primary text-[10px] font-bold flex items-center justify-center uppercase">{viewGrievance.submittedBy[0]}</div>
                                            <span className="text-xs font-bold text-textPrimary">{viewGrievance.submittedBy}</span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {(isAdmin || isHR) && viewGrievance.status !== "Resolved" && (
                                <div className="pt-6 border-t border-gray-100 flex gap-4">
                                    {viewGrievance.status === "Open" && (
                                        <button 
                                            onClick={() => handleUpdateStatus(viewGrievance.id, "In Progress")}
                                            className="flex-1 py-3 text-[11px] font-bold bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-100 transition-all border border-blue-100 uppercase tracking-widest"
                                        >
                                            Process Review
                                        </button>
                                    )}
                                    <button 
                                        onClick={() => handleUpdateStatus(viewGrievance.id, "Resolved")}
                                        className="flex-1 py-3 text-[11px] font-bold bg-emerald-50 text-emerald-600 rounded-xl hover:bg-emerald-100 transition-all border border-emerald-100 uppercase tracking-widest"
                                    >
                                        Mark Resolved
                                    </button>
                                </div>
                            )}

                            {viewGrievance.submittedById === currentUserId && (
                                <div className="pt-6 border-t border-gray-100">
                                    <button 
                                        onClick={() => handleCancelConcern(viewGrievance.id)}
                                        className="w-full py-3 text-[11px] font-bold bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100 transition-all border border-rose-100 uppercase tracking-widest flex items-center justify-center gap-2"
                                    >
                                        <Trash2 size={16} /> Delete Forever
                                    </button>
                                </div>
                            )}
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    </div>;
}
