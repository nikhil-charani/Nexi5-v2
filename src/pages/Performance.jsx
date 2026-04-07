import { TrendingUp, Award, MessageSquare, Loader2, Eye, X, Star, Target, Zap, CheckCircle2, AlertTriangle, Trophy, ClipboardList, CalendarDays, Search, Filter } from "lucide-react";
import { useAppContext } from "../hooks/useAppContext";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useMemo } from "react";
import { toast } from "sonner";

function Performance() {
    const { employees, attendance, tasks, projects, userRole, currentUser, updateEmployee } = useAppContext();
    const [loadingCycle, setLoadingCycle] = useState(false);
    const [viewingId, setViewingId] = useState(null);
    const [selectedEmpId, setSelectedEmpId] = useState(null);
    const [editScore, setEditScore] = useState(0);
    const [searchTerm, setSearchTerm] = useState("");
    const [filterRating, setFilterRating] = useState("All");

    const canEditScore = ["Admin", "Manager", "HR", "HR Head", "HR Recruiter"].includes(userRole || "");

    // --- 🧮 Calculation Logic ---
    const calculatePerformance = (emp) => {
        const uid = emp.uid || emp.id;
        const empAttendance = (attendance || []).filter(a => a.uid === uid || a.employeeId === uid);
        const presentDays = empAttendance.filter(a => a.status?.toLowerCase() === "present" || a.status?.toLowerCase() === "late").length;
        const totalDays = empAttendance.length || 1;
        const attendanceScore = (presentDays / totalDays) * 100;

        const empTasks = (tasks || []).filter(t => t.assignedToId === uid);
        const completedTasks = empTasks.filter(t => t.status?.toLowerCase() === "completed").length;
        const totalTasks = empTasks.length || 1;
        const taskScore = (completedTasks / totalTasks) * 100;

        const manualScoreRaw = emp.performanceScore || 0;
        const manualScore = manualScoreRaw * 20;

        const finalScore = (manualScore * 0.5) + (attendanceScore * 0.2) + (taskScore * 0.3);

        let rating = "Needs Improvement";
        let ratingColor = "bg-red-50 text-red-600 border-red-100";
        let ratingIcon = AlertTriangle;

        if (finalScore >= 90) {
            rating = "Excellent";
            ratingColor = "bg-emerald-50 text-emerald-600 border-emerald-100";
            ratingIcon = Trophy;
        } else if (finalScore >= 75) {
            rating = "Good";
            ratingColor = "bg-blue-50 text-blue-600 border-blue-100";
            ratingIcon = Star;
        } else if (finalScore >= 50) {
            rating = "Average";
            ratingColor = "bg-amber-50 text-amber-600 border-amber-100";
            ratingIcon = TrendingUp;
        }

        return {
            attendanceScore: Math.round(attendanceScore),
            taskScore: Math.round(taskScore),
            manualScore: manualScoreRaw.toFixed(1),
            finalScore: Math.round(finalScore),
            rating,
            ratingColor,
            ratingIcon
        };
    };

    // --- 🔐 RBAC Filtering (Enhanced Manager Visibility) ---
    const filteredEmployees = useMemo(() => {
        const role = userRole?.toUpperCase() || "";
        
        // Admins, HRs, and Managers can see all employees in the matrix
        if (["ADMIN", "HR", "HR HEAD", "HR RECRUITER", "HR ACCOUNTANT", "MANAGER"].some(r => role.includes(r))) {
            return employees;
        }

        // Standard employees can only see themselves
        if (role === "EMPLOYEE") {
            return employees.filter(e => (e.uid || e.id) === currentUser?.uid);
        }

        return [];
    }, [employees, userRole, currentUser]);

    const finalMatrixEmployees = useMemo(() => {
        return filteredEmployees.filter(emp => {
            const matchesSearch = (emp.name || "").toLowerCase().includes(searchTerm.toLowerCase()) || 
                                  (emp.employeeId || emp.id || "").toLowerCase().includes(searchTerm.toLowerCase());
            if (!matchesSearch) return false;

            if (filterRating !== "All") {
                const perf = calculatePerformance(emp);
                if (perf.rating !== filterRating) return false;
            }

            return true;
        });
    }, [filteredEmployees, searchTerm, filterRating, attendance, tasks]);

    const handleStartCycle = async () => {
        setLoadingCycle(true);
        await new Promise((r) => setTimeout(r, 1200));
        setLoadingCycle(false);
        toast.success("New Cycle Started", { description: "Q1 2025 cycle initialized." });
    };

    const handleViewResult = async (empId, currentScore) => {
        setViewingId(empId);
        await new Promise((r) => setTimeout(r, 600));
        setViewingId(null);
        setSelectedEmpId(empId);
        setEditScore(parseFloat(currentScore));
    };

    const handleSaveScore = () => {
        if (selectedEmpId) {
            updateEmployee(selectedEmpId, { performanceScore: editScore });
            toast.success("Score Updated", { description: `Rating set to ${editScore.toFixed(1)}.` });
            setSelectedEmpId(null);
        }
    };

    const activeEmployee = employees.find((e) => (e.uid || e.id) === selectedEmpId);

    // --- 👤 Employee Card View ---
    const renderEmployeeCard = () => {
        const emp = filteredEmployees[0];
        if (!emp) return (
            <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-gray-100 shadow-sm mt-6">
                <Target size={40} className="text-gray-200 mb-4" />
                <p className="text-textSecondary font-bold text-xs uppercase tracking-widest">Personal Data Loading...</p>
            </div>
        );
        const perf = calculatePerformance(emp);

        return (
            <div className="max-w-4xl mx-auto space-y-6">
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="p-8 bg-gradient-to-br from-[#0f4184] to-[#0b3166] text-white flex flex-col items-center relative">
                        <div className="w-16 h-16 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-xl font-bold mb-4">
                            {emp.name.charAt(0)}
                        </div>
                        <h2 className="text-2xl font-bold tracking-tight">{emp.name}</h2>
                        <p className="text-blue-200 text-xs font-bold uppercase tracking-widest mt-1 opacity-70">{emp.designation || "Staff Member"}</p>
                        
                        <div className="mt-8 flex flex-col items-center">
                            <span className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-60 mb-1">Final Performance Score</span>
                            <div className="text-6xl font-black tracking-tighter flex items-start">
                                {perf.finalScore}
                                <span className="text-xl mt-3 opacity-40 ml-1">%</span>
                            </div>
                            <div className={`mt-4 px-4 py-1 rounded-full border flex items-center gap-1.5 ${perf.ratingColor}`}>
                                <perf.ratingIcon size={12} />
                                <span className="text-[10px] font-bold uppercase tracking-widest">{perf.rating}</span>
                            </div>
                        </div>
                    </div>

                    <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 bg-slate-50/30">
                        {[
                            { label: "Attendance", value: `${perf.attendanceScore}%`, icon: CalendarDays, color: "text-blue-600", bg: "bg-blue-50" },
                            { label: "Tasks Done", value: `${perf.taskScore}%`, icon: ClipboardList, color: "text-emerald-600", bg: "bg-emerald-50" },
                            { label: "Appraisal", value: perf.manualScore, icon: Award, color: "text-amber-600", bg: "bg-amber-50" }
                        ].map((stat, i) => (
                            <div key={i} className="bg-white p-5 rounded-xl border border-gray-100 shadow-xs flex items-center gap-4">
                                <div className={`w-10 h-10 rounded-lg ${stat.bg} ${stat.color} flex items-center justify-center shrink-0`}>
                                    <stat.icon size={18} />
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">{stat.label}</span>
                                    <span className="text-lg font-bold text-slate-900">{stat.value}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </motion.div>
                
                <div className="bg-blue-50/50 rounded-2xl p-6 border border-blue-100/50 flex items-start gap-4">
                    <div className="w-8 h-8 rounded-lg bg-blue-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                        <MessageSquare size={16} />
                    </div>
                    <div>
                        <h4 className="text-blue-900 font-bold uppercase tracking-widest text-[10px] mb-1">Performance Insight</h4>
                        <p className="text-blue-700/70 text-xs font-medium leading-relaxed">
                            Your final index incorporates attendance logs, assigned task outcomes, and managerial reviews. Scores above 75% reflect peak performance.
                        </p>
                    </div>
                </div>
            </div>
        );
    };

    return <div className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
            <div>
                <div className="flex items-center gap-3 mb-1 text-[#0f4184]">
                    <Award size={24} className="shrink-0" />
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">Performance Analytics</h1>
                </div>
                <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mt-1">Weighted algorithmic scoring & talent oversight</p>
            </div>
            {canEditScore && (
                <button
                    onClick={handleStartCycle}
                    disabled={loadingCycle}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-bold shadow-sm disabled:opacity-70 bg-[#0f4184] hover:opacity-95 transition-all"
                >
                    {loadingCycle ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
                    {loadingCycle ? "Initializing..." : "New Cycle"}
                </button>
            )}
        </div>

        {userRole?.toUpperCase() !== "EMPLOYEE" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                {[
                    { label: "Talent Index", value: "4.2", sub: "/5.0", icon: TrendingUp, gradient: "from-[#0f4184] to-[#0b3166]" },
                    { label: "Elite Performers", value: "12%", sub: "of staff", icon: Trophy, gradient: "from-amber-400 to-orange-600" },
                    { label: "At Risk Staff", value: "24", sub: "tracking required", icon: AlertTriangle, gradient: "from-red-500 to-rose-600" }
                ].map((stat, i) => (
                    <motion.div key={i} whileHover={{ y: -2 }} className="bg-white p-6 rounded-2xl border border-gray-100 flex items-center gap-5 shadow-sm">
                        <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${stat.gradient} flex items-center justify-center shrink-0 shadow-sm shadow-black/10`}>
                            <stat.icon size={20} className="text-white" />
                        </div>
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-2">{stat.label}</p>
                            <div className="flex items-baseline gap-1.5 leading-none">
                                <span className="text-2xl font-bold text-slate-900 tracking-tight">{stat.value}</span>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{stat.sub}</span>
                            </div>
                        </div>
                    </motion.div>
                ))}
            </div>
        )}

        {userRole?.toUpperCase() === "EMPLOYEE" ? renderEmployeeCard() : (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-50 flex flex-col sm:flex-row sm:justify-between sm:items-center bg-gray-50/20 gap-4">
                    <div className="flex items-center gap-2">
                        <Target size={16} className="text-[#0f4184]" />
                        <h3 className="font-bold text-slate-800 uppercase tracking-widest text-[11px]">Performance Matrix</h3>
                    </div>
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                        <div className="relative flex-1 sm:flex-none">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                            <input
                                type="text"
                                placeholder="Search staff..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-xs w-full sm:w-64 focus:outline-none focus:ring-2 focus:ring-[#0f4184]/20 focus:border-[#0f4184] transition-all bg-white"
                            />
                        </div>
                        <div className="relative">
                            <select
                                value={filterRating}
                                onChange={(e) => setFilterRating(e.target.value)}
                                className="pl-3 pr-8 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#0f4184]/20 focus:border-[#0f4184] transition-all bg-white appearance-none cursor-pointer"
                            >
                                <option value="All">All Ratings</option>
                                <option value="Excellent">Excellent</option>
                                <option value="Good">Good</option>
                                <option value="Average">Average</option>
                                <option value="Needs Improvement">Needs Improvement</option>
                            </select>
                            <Filter className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={12} />
                        </div>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-gray-50/30">
                                <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-gray-50">Staff Member</th>
                                <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-gray-50 text-center">Manual</th>
                                <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-gray-50 text-center">Attendance</th>
                                <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-gray-50 text-center">Tasks</th>
                                <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-gray-50 text-center">Final</th>
                                <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-gray-50 text-center">Rating</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {finalMatrixEmployees.map((emp, i) => {
                                const perf = calculatePerformance(emp);
                                return <motion.tr
                                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }}
                                    key={emp.uid || emp.id}
                                    className="hover:bg-gray-50/50 transition-colors group cursor-pointer"
                                    onClick={() => handleViewResult(emp.uid || emp.id, perf.manualScore)}
                                >
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-4">
                                            <div className="w-9 h-9 rounded-lg bg-slate-50 flex items-center justify-center text-slate-900 text-xs font-bold border border-slate-100 group-hover:bg-[#0f4184] group-hover:text-white transition-all">
                                                {emp.name.charAt(0)}
                                            </div>
                                            <div>
                                                <div className="font-bold text-slate-800 text-sm tracking-tight">{emp.name}</div>
                                                <div className="text-[10px] text-slate-400 font-bold mt-1 uppercase tracking-widest flex items-center gap-2">
                                                    {(emp.employeeId || emp.id || "STAFF").slice(-12)}
                                                    {perf.finalScore < 50 && <span className="text-red-500 animate-pulse font-black">!</span>}
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <div className="inline-flex items-center gap-1 font-bold text-slate-700 bg-slate-100/50 px-2.5 py-1 rounded-lg text-xs">
                                            <Star size={10} className="text-amber-500 fill-amber-500" />
                                            {perf.manualScore}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <span className="text-xs font-bold text-blue-600">{perf.attendanceScore}%</span>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <span className="text-xs font-bold text-emerald-600">{perf.taskScore}%</span>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <span className="text-sm font-bold text-slate-900 tracking-tight">{perf.finalScore}%</span>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[9px] font-bold uppercase tracking-widest ${perf.ratingColor}`}>
                                            <perf.ratingIcon size={10} />
                                            {perf.rating}
                                        </div>
                                    </td>
                                </motion.tr>;
                            })}
                            {finalMatrixEmployees.length === 0 && (
                                <tr>
                                    <td colSpan="6" className="py-20 text-center">
                                        <div className="flex flex-col items-center">
                                            <Target size={32} className="text-gray-200 mb-3" />
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">No results found...</p>
                                            <p className="text-[9px] text-slate-400/60 mt-1 uppercase">Ensure personnel are assigned to project modules in the 'Projects & Staff' tab.</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        )}

        <AnimatePresence>
            {selectedEmpId && activeEmployee && (
                <div className="fixed inset-0 flex items-center justify-center z-[100] p-4">
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedEmpId(null)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
                    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                        className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
                    >
                        <div className="p-6 bg-gray-50/50 border-b border-gray-100 flex justify-between items-center">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-xl bg-[#0f4184] text-white flex items-center justify-center text-lg font-bold">
                                    {activeEmployee.name.charAt(0)}
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-slate-900 leading-none">{activeEmployee.name}</h2>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-2">Appraisal Detail</p>
                                </div>
                            </div>
                            <button onClick={() => setSelectedEmpId(null)} className="p-2 text-slate-400 hover:text-slate-900 transition-all">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-6 space-y-6">
                            {canEditScore ? (
                                <div className="space-y-6">
                                    <div className="bg-blue-50/30 rounded-xl p-5 border border-blue-100/50">
                                        <div className="flex items-center justify-between mb-6">
                                            <span className="text-[10px] font-bold text-blue-900 uppercase tracking-widest">Manual Appraisal Score</span>
                                            <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold">50% Impact</span>
                                        </div>
                                        <div className="flex items-center gap-6">
                                            <div className="flex-1">
                                                <input
                                                    type="range" min="1" max="5" step="0.1" value={editScore}
                                                    onChange={(e) => setEditScore(parseFloat(e.target.value))}
                                                    className="w-full h-2 bg-blue-100 rounded-lg appearance-none cursor-pointer accent-[#0f4184]"
                                                />
                                                <div className="flex justify-between mt-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                                                    <span>1.0</span>
                                                    <span>5.0</span>
                                                </div>
                                            </div>
                                            <div className="w-14 h-14 rounded-xl bg-[#0f4184] text-white flex flex-col items-center justify-center shadow-lg">
                                                <span className="text-xl font-bold">{editScore.toFixed(1)}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="p-4 rounded-xl border border-gray-100 bg-slate-50/30">
                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Attendance</span>
                                            <span className="text-sm font-bold text-slate-900">{calculatePerformance(activeEmployee).attendanceScore}%</span>
                                        </div>
                                        <div className="p-4 rounded-xl border border-gray-100 bg-slate-50/30">
                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Task Success</span>
                                            <span className="text-sm font-bold text-slate-900">{calculatePerformance(activeEmployee).taskScore}%</span>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-sm font-medium text-slate-500 text-center py-6">You are only permitted to view appraisal outcomes.</p>
                            )}
                        </div>
                        {canEditScore && (
                            <div className="p-6 border-t border-gray-100 flex justify-end gap-3">
                                <button onClick={() => setSelectedEmpId(null)} className="px-5 py-2.5 text-xs font-bold text-slate-400 hover:text-slate-900 transition-all">Cancel</button>
                                <button onClick={handleSaveScore} className="px-6 py-2.5 bg-[#0f4184] hover:bg-[#0b3166] text-white rounded-xl text-xs font-bold shadow-md transition-all">
                                    Commit Review
                                </button>
                            </div>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    </div>;
}

export default Performance;
