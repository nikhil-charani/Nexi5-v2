import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Search, Calendar, CheckCircle, Clock, X, MoreVertical, LayoutGrid, List as ListIcon, Trash2, Edit2, AlertCircle, ChevronDown, User, Briefcase, UserPlus } from "lucide-react";
import { useAppContext } from "../hooks/useAppContext";
import { toast } from "sonner";
import { getTasks, createTask, updateTaskStatus, deleteTask } from "../api/taskApi";
import { getProjects } from "../api/companyProjectApi";
const PRIORITY_STYLES = {
    Low: { badge: "badge-neutral", dot: "bg-slate-400", bg: "from-slate-500 to-slate-600" },
    Medium: { badge: "badge-info", dot: "bg-blue-500", bg: "from-blue-500 to-cyan-600" },
    High: { badge: "badge-warning", dot: "bg-amber-500", bg: "from-amber-500 to-orange-600" },
    Critical: { badge: "badge-danger", dot: "bg-rose-500", bg: "from-rose-500 to-pink-600" }
};
function Tasks() {
    const { employees, currentUser, userRole } = useAppContext();
    // --- Role Check ---
    const isManagement = ["ADMIN", "MANAGER", "HR"].includes(userRole?.toUpperCase());

    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [filterStatus, setFilterStatus] = useState("All");
    const [isModalOpen, setModalOpen] = useState(false);
    const [viewMode, setViewMode] = useState(isManagement ? "list" : "kanban");
    const [newTask, setNewTask] = useState({ title: "", description: "", assignedToId: "", priority: "Medium", dueDate: "" });
    const [draggedTaskId, setDraggedTaskId] = useState(null);
    const [dragOverCol, setDragOverCol] = useState(null);

    // --- Management Panel State ---
    const [managementProjects, setManagementProjects] = useState([]);
    const [selectedProjectId, setSelectedProjectId] = useState("");
    const [rowTasks, setRowTasks] = useState({});
    const [isPanelSubmitting, setIsPanelSubmitting] = useState(false);
    const [projectLoading, setProjectLoading] = useState(false);
    const matrixRef = useRef(null);

    useEffect(() => {
        fetchTasks();
        if (isManagement) fetchProjects();
    }, [currentUser, isManagement]);

    const fetchProjects = async () => {
        try {
            setProjectLoading(true);
            const data = await getProjects(currentUser?.token);
            setManagementProjects(data);
        } catch (err) {
            console.error("Failed to load projects for assignment panel", err);
        } finally {
            setProjectLoading(false);
        }
    };

    const fetchTasks = async () => {
        if (!currentUser?.token) return;
        try {
            setLoading(true);
            const data = await getTasks(currentUser.token);
            setTasks(data);
        } catch (err) {
            toast.error(err.message || "Failed to load tasks");
        } finally {
            setLoading(false);
        }
    };

    const displayEmpId = (task) => {
        if (task.employeeId && task.employeeId !== "—") return task.employeeId;
        const emp = (employees || []).find(e => e.uid === task.assignedToId || e.id === task.assignedToId);
        return emp?.employeeId || task.assignedToId || "—";
    };

    const displayEmpName = (task) => {
        if (task.assignedTo && task.assignedTo !== "Unknown") return task.assignedTo;
        const emp = (employees || []).find(e => e.uid === task.assignedToId || e.id === task.assignedToId);
        return emp?.name || task.assignedTo || "Unknown";
    };

    const filtered = tasks.filter((t) => {
        const empIdStr = displayEmpId(t);
        const matchSearch = String(t.title || "").toLowerCase().includes(search.toLowerCase()) || 
                           String(t.assignedTo || "").toLowerCase().includes(search.toLowerCase()) ||
                           String(empIdStr).toLowerCase().includes(search.toLowerCase());
        const matchStatus = filterStatus === "All" || t.status === filterStatus;
        
        // Strict RBAC: Employees only see their own tasks
        if (userRole?.toUpperCase() === "EMPLOYEE") {
            return matchSearch && matchStatus && t.assignedToId === currentUser?.uid;
        }
        
        return matchSearch && matchStatus;
    });

    const updateStatus = async (id, status) => {
        try {
            await updateTaskStatus(id, status, currentUser?.token);
            setTasks((prev) => prev.map((t) => t.id === id ? { ...t, status } : t));
            toast.success(`Task moved to ${status}`);
        } catch (err) {
            toast.error(err.message || "Failed to update task status");
        }
    };

    const handleDeleteTask = async (id) => {
        if (!window.confirm("Are you sure you want to delete this task?")) return;
        try {
            await deleteTask(id, currentUser?.token);
            setTasks((prev) => prev.filter((t) => t.id !== id));
            toast.success("Task deleted successfully");
        } catch (err) {
            toast.error(err.message || "Failed to delete task");
        }
    };
    const handleDragStart = (e, taskId) => {
        setDraggedTaskId(taskId);
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", taskId);
    };
    const handleDragOver = (e, col) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setDragOverCol(col);
    };
    const handleDrop = (e, col) => {
        e.preventDefault();
        const id = e.dataTransfer.getData("text/plain") || draggedTaskId;
        if (id) {
            const task = tasks.find((t) => t.id === id);
            if (task && task.status !== col) updateStatus(id, col);
        }
        setDraggedTaskId(null);
        setDragOverCol(null);
    };
    const handleDragEnd = () => {
        setDraggedTaskId(null);
        setDragOverCol(null);
    };
    const handleRowAssign = async (member) => {
        const id = member.assignedToId;
        const input = rowTasks[id] || { title: "", priority: "Medium", dueDate: "" };

        if (!input.title || !input.dueDate) {
            toast.error(`Please provide a Task Goal and Deadline for ${member.assignedTo || member.name}.`);
            return;
        }

        setIsPanelSubmitting(true);
        try {
            const finalDescription = `[Dept: ${member?.department || "General"}]`;

            const taskData = {
                title: input.title,
                description: finalDescription,
                assignedTo: member?.assignedTo || member?.name || "Unknown",
                assignedToId: id,
                employeeId: member.employeeId || "—",
                priority: input.priority || "Medium",
                dueDate: input.dueDate,
                status: "Pending"
            };

            const res = await createTask(taskData, currentUser?.token);
            
            // Sync local state
            setTasks(prev => [{ id: res.taskId, ...taskData, createdAt: new Date().toISOString() }, ...prev]);
            
            // Clear only this row's inputs
            setRowTasks(prev => ({
                ...prev,
                [id]: { title: "", priority: "Medium", dueDate: "" }
            }));
            toast.success(`Task assigned to ${member.assignedTo || member.name}!`);
        } catch (err) {
            toast.error(err.message || "Failed to assign task");
        } finally {
            setIsPanelSubmitting(false);
        }
    };

    const handleJumpToAssign = (task) => {
        // Find project that contains this employee
        const project = managementProjects.find(p => 
            (p.modules || []).some(m => m.assignedToId === task.assignedToId)
        );

        if (project) {
            setSelectedProjectId(project.id);
            // Scroll to matrix
            matrixRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            toast.info(`Project "${project.projectName}" selected for ${task.assignedTo}`);
        } else {
            // Fallback: just scroll to top if no specific project match
            matrixRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            toast.info("Select a project to assign a new task to this member.");
        }
    };

    const selectedProjectTeam = (managementProjects.find(p => p.id === selectedProjectId)?.modules || [])
        .filter(m => !tasks.some(t => t.assignedToId === m.assignedToId && t.status !== "Completed"))
        .map(m => {
            const emp = employees.find(e => e.uid === m.assignedToId || e.id === m.assignedToId);
            return { ...m, employeeId: m.employeeId || emp?.employeeId || "—" };
        });

    const colTasks = (s) => filtered.filter((t) => t.status === s);
    return <div className="space-y-5 h-full flex flex-col">
        {
            /* Header */
        }
        <div className="flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
            <div>
                <div className="flex items-center gap-2.5 mb-1 text-primary">
                    <CheckCircle size={20} className="shrink-0" />
                    <h1 className="text-xl font-black tracking-tight text-slate-900">Task Management</h1>
                </div>
                <p className="text-slate-400 text-sm font-medium">Assign, track, and manage team objectives in real-time.</p>
            </div>
            <div className="flex items-center gap-2">
                {!isManagement && (
                    <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                        <button
                            onClick={() => setViewMode("kanban")}
                            className={`p-1.5 rounded-lg transition-all ${viewMode === "kanban" ? "bg-white dark:bg-slate-700 shadow-sm text-cyan-600 dark:text-cyan-400" : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"}`}
                        >
                            <LayoutGrid size={16} />
                        </button>
                        <button
                            onClick={() => setViewMode("list")}
                            className={`p-1.5 rounded-lg transition-all ${viewMode === "list" ? "bg-white dark:bg-slate-700 shadow-sm text-cyan-600 dark:text-cyan-400" : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"}`}
                        >
                            <ListIcon size={16} />
                        </button>
                    </div>
                )}
                {isManagement && (
                    <motion.button
                        whileHover={{ scale: 1.02, y: -1 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setModalOpen(true)}
                        className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-white text-sm font-black shadow-lg gradient-bg-primary transition-all"
                    >
                        <Plus size={16} /> New Task
                    </motion.button>
                )}
            </div>
        </div>

        {/* --- MANAGER TASK ASSIGNMENT PANEL --- */}
        {isManagement && (
            <motion.div 
                ref={matrixRef}
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white dark:bg-slate-900 rounded-3xl border-l-[6px] border-l-blue-500 border border-slate-100 dark:border-slate-800 p-6 shadow-xl shadow-slate-200/50 dark:shadow-none"
            >
                <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
                        <Briefcase className="text-blue-600 dark:text-blue-400" size={18} />
                    </div>
                    <div>
                        <h2 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">Assign Task to Project Team</h2>
                        <p className="text-[11px] text-slate-400 font-medium">Link team objectives directly to active projects.</p>
                    </div>
                </div>

                <div className="space-y-6">
                    {/* Top Bar: Project Selection */}
                    <div className="flex flex-col md:flex-row gap-4 items-end">
                        <div className="flex-1 space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">1. Select Project</label>
                            <div className="relative">
                                <select 
                                    value={selectedProjectId}
                                    onChange={(e) => { setSelectedProjectId(e.target.value); setRowTasks({}); }}
                                    className="w-full h-12 bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 rounded-2xl px-5 text-sm font-bold text-slate-700 dark:text-slate-300 appearance-none focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                                >
                                    <option value="">Select an active project to view team...</option>
                                    {managementProjects.map(p => (
                                        <option key={p.id} value={p.id}>{p.projectName}</option>
                                    ))}
                                </select>
                                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                            </div>
                        </div>
                    </div>

                    {/* Step 2: Team Table (appears on project selection) */}
                    <AnimatePresence mode="wait">
                        {selectedProjectId && (
                            <motion.div 
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="overflow-hidden"
                            >
                                <div className="space-y-3">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">2. Team Assignment Matrix</label>
                                    <div className="border border-slate-100 dark:border-slate-800 rounded-3xl overflow-hidden bg-slate-50/30 dark:bg-slate-800/20 overflow-x-auto">
                                        <table className="w-full text-left border-collapse min-w-[900px]">
                                            <thead>
                                                <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                                                    <th className="px-5 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest w-[20%]">Team Member</th>
                                                    <th className="px-5 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest w-[30%]">3. Task Goal</th>
                                                    <th className="px-5 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest w-[20%]">4. Priority</th>
                                                    <th className="px-5 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest w-[20%]">5. Deadline</th>
                                                    <th className="px-5 py-3 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest w-[10%]">Action</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100/50 dark:divide-slate-800/30">
                                                {selectedProjectTeam.length > 0 ? selectedProjectTeam.map((m) => {
                                                    const rowState = rowTasks[m.assignedToId] || { title: "", priority: "Medium", dueDate: "" };
                                                    const updateRow = (field, val) => setRowTasks(prev => ({
                                                        ...prev,
                                                        [m.assignedToId]: { ...(prev[m.assignedToId] || { title: "", priority: "Medium", dueDate: "" }), [field]: val }
                                                    }));

                                                    return <tr 
                                                        key={m.assignedToId}
                                                        className="group hover:bg-slate-50/50 dark:hover:bg-white/5 transition-all"
                                                    >
                                                        <td className="px-5 py-4">
                                                            <div className="flex items-center gap-3">
                                                                <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-[11px] font-black text-white shadow-sm transition-transform group-hover:scale-105 bg-slate-400`}>
                                                                    {(m.assignedTo || m.name)?.charAt(0)}
                                                                </div>
                                                                <div className="flex flex-col">
                                                                    <span className="text-[13px] font-black leading-tight text-slate-700 dark:text-slate-300">
                                                                        {m.assignedTo || m.name}
                                                                    </span>
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="text-[10px] font-bold text-slate-400">{m.department || "General"}</span>
                                                                        <span className="text-[10px] font-bold text-blue-500 bg-blue-50 dark:bg-blue-900/20 px-1.5 py-0.5 rounded-md">#{m.employeeId}</span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-3 py-4">
                                                            <input 
                                                                value={rowState.title}
                                                                onChange={(e) => updateRow("title", e.target.value)}
                                                                placeholder="Goal..."
                                                                className="w-full h-10 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-800 rounded-xl px-4 text-xs font-bold text-slate-700 dark:text-slate-300 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                                                            />
                                                        </td>
                                                        <td className="px-3 py-4">
                                                            <div className="relative">
                                                                <select 
                                                                    value={rowState.priority}
                                                                    onChange={(e) => updateRow("priority", e.target.value)}
                                                                    className="w-full h-10 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-800 rounded-xl px-4 text-xs font-bold text-slate-700 dark:text-slate-300 appearance-none focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                                                                >
                                                                    {["Low", "Medium", "High", "Critical"].map(p => <option key={p}>{p}</option>)}
                                                                </select>
                                                                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={12} />
                                                            </div>
                                                        </td>
                                                        <td className="px-3 py-4">
                                                            <input 
                                                                type="date"
                                                                value={rowState.dueDate}
                                                                onChange={(e) => updateRow("dueDate", e.target.value)}
                                                                className="w-full h-10 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-800 rounded-xl px-3 text-xs font-bold text-slate-700 dark:text-slate-300 outline-none transition-all focus:ring-4 focus:ring-blue-500/10"
                                                            />
                                                        </td>
                                                        <td className="px-5 py-4 text-center">
                                                            <button 
                                                                onClick={() => handleRowAssign(m)}
                                                                disabled={isPanelSubmitting}
                                                                className="w-10 h-10 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-lg shadow-blue-500/20 flex items-center justify-center transition-all disabled:opacity-50 hover:-translate-y-0.5 active:translate-y-0"
                                                                title="Add Task for this member"
                                                            >
                                                                {isPanelSubmitting ? <Clock className="animate-spin" size={14} /> : <Plus size={18} />}
                                                            </button>
                                                        </td>
                                                    </tr>;
                                                }) : (
                                                    <tr>
                                                        <td colSpan={5} className="px-5 py-10 text-center">
                                                            <div className="flex flex-col items-center gap-2">
                                                                <div className="w-12 h-12 rounded-full bg-slate-50 dark:bg-slate-800/50 flex items-center justify-center text-slate-300">
                                                                    <CheckCircle size={24} />
                                                                </div>
                                                                <p className="text-sm font-bold text-slate-500">All team members are currently busy with active tasks!</p>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                </div>
            </motion.div>
        )}

        {
            /* Toolbar */
        }
        <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#0f4184] transition-colors duration-300" size={18} />
                <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search tasks, assignees..."
                    className="w-full bg-white border border-gray-200 rounded-2xl py-3.5 pl-12 pr-10 text-[14px] sm:text-[15px] focus:bg-white focus:border-primary focus:ring-[4px] focus:ring-primary/5 outline-none transition-all duration-300 placeholder:text-gray-400 font-bold text-slate-700 shadow-sm hover:border-gray-300 h-[52px]"
                />
                {search && (
                  <button
                    onClick={() => setSearch("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-gray-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
                  >
                    <X size={16} />
                  </button>
                )}
            </div>
            <div className="flex gap-1 bg-slate-100/50 dark:bg-slate-800/50 p-1.5 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-x-auto custom-scrollbar no-scrollbar">
                {["All", "Pending", "In Progress", "Completed"].map((s) => <button
                    key={s}
                    onClick={() => setFilterStatus(s)}
                    className={`px-4 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap transition-all ${filterStatus === s ? "bg-white dark:bg-slate-700 text-cyan-600 dark:text-cyan-400 shadow-sm" : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"}`}
                >
                    {s}
                </button>)}
            </div>
        </div>

        {/* Main View Area (Kanban for Employees, List for Managers) */}
        {!isManagement && viewMode === "kanban" ? <div className="flex lg:grid lg:grid-cols-3 gap-5 flex-1 min-h-0 overflow-x-auto pb-2 lg:overflow-hidden">
            {["Pending", "In Progress", "Completed"].map((col) => {
                const isOver = dragOverCol === col;
                const colColor = col === "Pending" ? "bg-slate-400" : col === "In Progress" ? "bg-blue-500" : "bg-emerald-500";
                const colRing = col === "Pending" ? "ring-slate-300" : col === "In Progress" ? "ring-blue-400" : "ring-emerald-400";
                return <div
                    key={col}
                    className="flex flex-col h-full min-h-[400px] min-w-[280px] lg:min-w-0 flex-shrink-0 lg:flex-shrink"
                    onDragOver={(e) => handleDragOver(e, col)}
                    onDragLeave={() => setDragOverCol(null)}
                    onDrop={(e) => handleDrop(e, col)}
                >
                    {
                        /* Column header */
                    }
                    <div className={`flex items-center gap-2 mb-3 px-3 py-2.5 rounded-2xl transition-all ${isOver ? "bg-cyan-50 dark:bg-cyan-900/20 ring-2 " + colRing : "bg-slate-50 dark:bg-slate-800/50"}`}>
                        <div className={`w-2 h-2 rounded-full ${colColor}`} />
                        <h3 className="font-black text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400">{col}</h3>
                        <span className="ml-auto text-[10px] font-black bg-white dark:bg-slate-700 text-slate-500 px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">{colTasks(col).length}</span>
                        {isOver && <span className="text-[10px] font-bold text-cyan-500 animate-pulse">Drop here</span>}
                    </div>

                    {
                        /* Drop zone indicator */
                    }
                    <div className={`flex-1 overflow-y-auto custom-scrollbar pr-1 space-y-3 pb-10 rounded-2xl transition-all duration-200 ${isOver ? "ring-2 ring-dashed " + colRing + " ring-offset-0 bg-cyan-50/30 dark:bg-cyan-900/10 p-2" : ""}`}>
                        {colTasks(col).map((task, i) => {
                            const style = PRIORITY_STYLES[task.priority];
                            const isDragging = draggedTaskId === task.id;
                            return <div
                                key={task.id}
                                draggable
                                onDragStart={(e) => handleDragStart(e, task.id)}
                                onDragEnd={handleDragEnd}
                                className="group"
                            >
                                <motion.div
                                    layout
                                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                                    animate={{ opacity: isDragging ? 0.35 : 1, scale: isDragging ? 0.96 : 1, y: 0 }}
                                    transition={{ delay: i * 0.04, type: "spring", stiffness: 260, damping: 20 }}
                                    className={`bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all cursor-grab active:cursor-grabbing select-none ${isDragging ? "ring-2 ring-cyan-300 dark:ring-cyan-700" : ""}`}
                                    style={{ boxShadow: isDragging ? "0 20px 40px -8px rgba(8,145,178,0.2)" : "0 1px 3px rgba(0,0,0,0.04), 0 8px 24px -4px rgba(0,0,0,0.04)" }}
                                >
                                    {
                                        /* Drag handle dots + header */
                                    }
                                    <div className="flex items-start justify-between gap-3 mb-3">
                                        <div className="space-y-1 flex-1 min-w-0">
                                            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-black uppercase rounded-lg ${style.badge}`}>
                                                <span className={`w-1 h-1 rounded-full ${style.dot}`} />
                                                {task.priority}
                                            </span>
                                            <h4 className="text-[13px] font-black text-slate-900 dark:text-white leading-tight">{task.title}</h4>
                                        </div>
                                        {
                                            /* Drag handle visual */
                                        }
                                        <div className="flex flex-col gap-0.5 opacity-20 group-hover:opacity-60 transition-opacity shrink-0 mt-1">
                                            {[0, 1, 2].map((d) => <div key={d} className="flex gap-0.5">{[0, 1].map((dd) => <div key={dd} className="w-1 h-1 rounded-full bg-slate-400" />)}</div>)}
                                        </div>
                                    </div>

                                    <p className="text-[12px] text-slate-400 dark:text-slate-500 line-clamp-2 mb-4 leading-relaxed">{task.description}</p>

                                    <div className="pt-3.5 border-t border-slate-50 flex items-center justify-between">
                                        <div className="flex items-center gap-2.5">
                                            <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${style.bg} flex items-center justify-center text-white text-[10px] font-black shrink-0 shadow-sm`}>
                                                {displayEmpName(task).charAt(0)}
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="text-[11px] font-black text-slate-900 dark:text-slate-100 leading-tight">{displayEmpName(task)}</span>
                                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">Assignee</span>
                                            </div>
                                        </div>
                                        <div className="flex flex-col items-end">
                                            <div className="flex items-center gap-1 text-[10px] font-black text-slate-500">
                                                <Calendar size={11} className="text-primary" />
                                                {task.dueDate}
                                            </div>
                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">Deadline</span>
                                        </div>
                                    </div>

                                    <div className="mt-4 flex gap-2">
                                        {col === "Pending" && (
                                            <button 
                                                onClick={() => updateStatus(task.id, "In Progress")} 
                                                className="flex-1 text-[10px] font-black py-2 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-xl transition-all border border-indigo-100/50"
                                            >
                                                Start Task
                                            </button>
                                        )}
                                        {col === "In Progress" && (
                                            <button 
                                                onClick={() => updateStatus(task.id, "Completed")} 
                                                className="flex-1 text-[10px] font-black py-2 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-xl transition-all border border-emerald-100/50"
                                            >
                                                Mark Done
                                            </button>
                                        )}
                                        <button 
                                            onClick={() => handleDeleteTask(task.id)}
                                            className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                                            title="Delete Task"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </motion.div>
                            </div>;
                        })}
                        {colTasks(col).length === 0 && <div className={`flex flex-col items-center justify-center py-12 border-2 border-dashed rounded-3xl text-slate-300 dark:text-slate-700 transition-all ${isOver ? "border-cyan-300 dark:border-cyan-700 bg-cyan-50/50 dark:bg-cyan-900/10 text-cyan-400 dark:text-cyan-600" : "border-slate-200 dark:border-slate-800"}`}>
                            {col === "Completed" ? <CheckCircle size={32} strokeWidth={1.5} /> : <Clock size={32} strokeWidth={1.5} />}
                            <p className="text-[11px] font-bold mt-2 uppercase tracking-widest">
                                {isOver ? "Release to drop" : "No tasks"}
                            </p>
                        </div>}
                    </div>
                </div>;
            })}
        </div> : <div className="page-card overflow-hidden">
            <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-sm">
                    <thead className="bg-slate-50/80 dark:bg-slate-800/40">
                        <tr>
                            <th className="th">Task Details</th>
                            <th className="th">Priority</th>
                            <th className="th">Assignee</th>
                            <th className="th">Emp ID</th>
                            <th className="th">Due Date</th>
                            <th className="th">Status</th>
                            <th className="th text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 dark:divide-slate-800/70">
                        {filtered.map((task, i) => {
                            const style = PRIORITY_STYLES[task.priority];
                            return <motion.tr
                                key={task.id}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: i * 0.03 }}
                                className="bg-white dark:bg-slate-900 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                            >
                                <td className="td max-w-sm">
                                    <div className="space-y-0.5">
                                        <p className="font-bold text-slate-800 dark:text-white leading-tight">{task.title}</p>
                                        <p className="text-[11px] text-slate-400 dark:text-slate-500 line-clamp-1">{task.description}</p>
                                    </div>
                                </td>
                                <td className="td">
                                    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-black uppercase rounded-lg ${style.badge}`}>
                                        <span className={`w-1 h-1 rounded-full ${style.dot}`} />
                                        {task.priority}
                                    </span>
                                </td>
                                <td className="td">
                                    <div className="flex items-center gap-2">
                                        <div className={`w-6 h-6 rounded-lg bg-gradient-to-br ${style.bg} flex items-center justify-center text-white text-[9px] font-black shrink-0`}>
                                            {displayEmpName(task).charAt(0)}
                                        </div>
                                        <span className="font-bold text-slate-600 dark:text-slate-400 text-xs">{displayEmpName(task)}</span>
                                    </div>
                                </td>
                                <td className="td">
                                    <span className="text-[11px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg">
                                        {displayEmpId(task)}
                                    </span>
                                </td>
                                <td className="td text-slate-500 text-xs">{task.dueDate}</td>
                                <td className="td">
                                    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-black uppercase rounded-lg ${task.status === "Completed" ? "badge-success" : task.status === "In Progress" ? "badge-info" : "badge-neutral"}`}>
                                        <span className={`w-1 h-1 rounded-full ${task.status === "Completed" ? "bg-emerald-500" : task.status === "In Progress" ? "bg-blue-500" : "bg-slate-400"}`} />
                                        {task.status}
                                    </span>
                                </td>
                                <td className="td text-right">
                                    <div className="flex items-center justify-end">
                                        {isManagement && task.status === "Completed" && (
                                            <button 
                                                onClick={() => handleJumpToAssign(task)}
                                                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg text-[10px] font-black transition-all mr-2 group"
                                                title={`Assign new task to ${task.assignedTo}`}
                                            >
                                                <UserPlus size={12} className="group-hover:scale-110 transition-transform" /> 
                                                Assign New
                                            </button>
                                        )}
                                        <button className="p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors">
                                            <MoreVertical size={14} />
                                        </button>
                                    </div>
                                </td>
                            </motion.tr>;
                        })}
                    </tbody>
                </table>
            </div>
        </div>}

        {
            /* New Task Modal */
        }
        <AnimatePresence>
            {isModalOpen && <div className="fixed inset-0 flex items-center justify-center z-[100] p-4">
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setModalOpen(false)} className="absolute inset-0 bg-slate-900/50 backdrop-blur-md" />
                <motion.div
                    initial={{ opacity: 0, scale: 0.92, y: 24 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.92, y: 24 }}
                    transition={{ type: "spring", stiffness: 300, damping: 28 }}
                    className="relative w-full max-w-lg bg-white dark:bg-slate-950 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]"
                >
                    <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                        <div>
                            <h2 className="text-lg font-black text-slate-900 dark:text-white">Create New Task</h2>
                            <p className="text-xs text-slate-400 mt-0.5">Assign a goal or objective to your team member</p>
                        </div>
                        <button onClick={() => setModalOpen(false)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 transition-all"><X size={18} /></button>
                    </div>

                    <div className="p-6 overflow-y-auto custom-scrollbar space-y-5">
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Task Title *</label>
                            <input value={newTask.title} onChange={(e) => setNewTask((p) => ({ ...p, title: e.target.value }))} className="input-base" placeholder="What needs to be done?" />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Context / Description</label>
                            <textarea value={newTask.description} onChange={(e) => setNewTask((p) => ({ ...p, description: e.target.value }))} rows={4} className="input-base resize-none" placeholder="Provide more details..." />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Assignee *</label>
                                <select value={newTask.assignedToId} onChange={(e) => setNewTask((p) => ({ ...p, assignedToId: e.target.value }))} className="input-base appearance-none">
                                    <option value="">Select individual</option>
                                    {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Priority</label>
                                <select value={newTask.priority} onChange={(e) => setNewTask((p) => ({ ...p, priority: e.target.value }))} className="input-base appearance-none">
                                    {["Low", "Medium", "High", "Critical"].map((p) => <option key={p}>{p}</option>)}
                                </select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Due Date *</label>
                            <input type="date" value={newTask.dueDate} onChange={(e) => setNewTask((p) => ({ ...p, dueDate: e.target.value }))} className="input-base" />
                        </div>
                    </div>

                    <div className="p-5 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3">
                        <button onClick={() => setModalOpen(false)} className="px-5 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all">Cancel</button>
                        <motion.button
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={async () => {
                                if (!newTask.title || !newTask.assignedToId || !newTask.dueDate) {
                                    toast.error("Please fill all required fields.");
                                    return;
                                }
                                
                                const emp = employees.find((e) => e.id === newTask.assignedToId);
                                
                                try {
                                    const taskData = {
                                        ...newTask,
                                        assignedTo: emp?.name || "Unknown"
                                    };
                                    const res = await createTask(taskData, currentUser?.token);
                                    
                                    // Add to local state
                                    setTasks((prev) => [{ id: res.taskId, ...taskData, status: "Pending", createdAt: new Date().toISOString() }, ...prev]);
                                    
                                    setModalOpen(false);
                                    setNewTask({ title: "", description: "", assignedToId: "", priority: "Medium", dueDate: "" });
                                    toast.success("Task assigned successfully!");
                                } catch (err) {
                                    toast.error(err.message || "Failed to assign task");
                                }
                            }}
                            className="px-8 py-2.5 text-sm font-black text-white rounded-xl shadow-lg gradient-bg-primary hover:shadow-cyan-500/25 transition-all"
                        >
                            Publish Task
                        </motion.button>
                    </div>
                </motion.div>
            </div>}
        </AnimatePresence>
    </div>;
}
export default Tasks;
