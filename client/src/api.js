import axios from 'axios';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5001',
});

export const getTasks = async (status, assignedTo, page = 1, limit = 10) => {
    const params = { page, limit };
    if (status) params.status = status;
    if (assignedTo) params.assignedTo = assignedTo;
    const response = await api.get('/tasks', { params });
    return response.data;
};

export const getUsers = async () => {
    const response = await api.get('/users');
    return response.data;
};

export const createTask = async (taskData) => {
    const response = await api.post('/tasks', taskData);
    return response.data;
};

export const updateTask = async (id, taskData) => {
    const response = await api.patch(`/tasks/${id}`, taskData);
    return response.data;
};

// Deprecated: use updateTask instead, but keeping for backward compatibility if needed temporarily
export const updateTaskStatus = async (id, status) => {
    return updateTask(id, { status });
};

export const deleteTask = async (id) => {
    const response = await api.delete(`/tasks/${id}`);
    return response.data;
};

export const getStats = async () => {
    const response = await api.get('/stats');
    return response.data;
};

export default api;
