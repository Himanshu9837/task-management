import { useState, useEffect } from 'react';
import { getStats } from '../api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { Users, CheckCircle, AlertTriangle, List } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Dashboard = () => {
    const { user } = useAuth();
    const [stats, setStats] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const data = await getStats();
                setStats(data);
            } catch (err) {
                console.error("Failed to fetch stats", err);
                setError('Failed to load dashboard data.');
            } finally {
                setIsLoading(false);
            }
        };

        fetchStats();
    }, []);

    if (isLoading) return <div className="p-8 text-center text-gray-500">Loading dashboard...</div>;
    if (error) return <div className="p-8 text-center text-red-500">{error}</div>;
    if (!stats) return null;

    // Vibrant ClickUp-like colors
    const COLORS = ['#7B68EE', '#36C5F0', '#2ECCC4', '#E01E5A', '#FF9F1C', '#FF4081', '#2196F3', '#4CAF50'];

    // Extract specific metrics
    const unassignedCount = stats.tasksByUser.find(u => u.name === 'Unassigned')?.count || 0;
    const completedCount = stats.tasksByStatus.find(s => s.name === 'COMPLETED')?.value || 0;

    // Filter out 0 values for Pie charts to look cleaner
    const activeStatusData = stats.tasksByStatus.filter(s => s.value > 0);
    const activeUserData = stats.tasksByUser.filter(u => u.count > 0);

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-end mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
                    <p className="text-gray-500 text-sm">Welcome back, {user?.name}</p>
                </div>
                <div className="text-gray-400 text-xs">Updated just now</div>
            </div>

            {/* Top Row: Metric Cards & Pie Charts */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">

                {/* Column 1: Metrics (Unassigned & Completed) - Span 3 */}
                <div className="md:col-span-3 flex flex-col gap-6">
                    {/* Unassigned Card */}
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-center h-full">
                        <p className="text-gray-500 font-medium mb-2">Unassigned</p>
                        <p className="text-4xl font-bold text-gray-800">{unassignedCount}</p>
                    </div>
                    {/* Completed Card */}
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-center h-full">
                        <p className="text-gray-500 font-medium mb-2">Completed</p>
                        <p className="text-4xl font-bold text-gray-800">{completedCount}</p>
                    </div>
                </div>

                {/* Column 2: Workload by Status (Pie) - Span 4 */}
                <div className="md:col-span-4 bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <h3 className="text-gray-700 font-medium mb-4">Workload by Status</h3>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={activeStatusData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={80}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {activeStatusData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip />
                                <Legend verticalAlign="bottom" height={36} />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Column 3: Total Tasks by Assignee (Pie) - Span 5 */}
                <div className="md:col-span-5 bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <h3 className="text-gray-700 font-medium mb-4">Total Tasks by Assignee</h3>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={activeUserData}
                                    dataKey="count"
                                    nameKey="name"
                                    cx="50%"
                                    cy="50%"
                                    outerRadius={80}
                                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                >
                                    {activeUserData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Bottom Row: Work Load (Bar Chart) */}
            <div className="grid grid-cols-1 gap-6">
                {/* Work Load by Assignee */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <h3 className="text-gray-700 font-medium mb-6">Work Load by Assignee (Count)</h3>
                    <div className="h-80">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                                data={stats.tasksByUser}
                                margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                                barSize={40}
                            >
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                                <XAxis
                                    dataKey="name"
                                    tick={{ fill: '#6B7280', fontSize: 12 }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    tick={{ fill: '#6B7280', fontSize: 12 }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip
                                    cursor={{ fill: '#F3F4F6' }}
                                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                                />
                                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                                    {stats.tasksByUser.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
