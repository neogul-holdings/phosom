// Re-export so expo-router keeps a /login route. The real screen lives
// in src/online/auth/LoginScreen.tsx alongside the rest of the online
// module — this file just keeps the file-based router happy.

export { default } from '@/online/auth/LoginScreen';
