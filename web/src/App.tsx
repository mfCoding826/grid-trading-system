import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const EtfList = lazy(() => import('./pages/EtfList'))
const EtfScreener = lazy(() => import('./pages/EtfScreener'))
const GridPlanCreate = lazy(() => import('./pages/GridPlanCreate'))
const GridPlanDetail = lazy(() => import('./pages/GridPlanDetail'))
const Positions = lazy(() => import('./pages/Positions'))
const Backtest = lazy(() => import('./pages/Backtest'))
const DailyOps = lazy(() => import('./pages/DailyOps'))
const Reflection = lazy(() => import('./pages/Reflection'))
const Emergency = lazy(() => import('./pages/Emergency'))
const Glossary = lazy(() => import('./pages/Glossary'))
const HeldPlans = lazy(() => import('./pages/HeldPlans'))
const Settings = lazy(() => import('./pages/Settings'))

export default function App() {
  return (
    <Layout>
      <Suspense fallback={<div className="flex h-64 items-center justify-center text-muted-foreground">加载中...</div>}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/etfs" element={<EtfList />} />
          <Route path="/screener" element={<EtfScreener />} />
          <Route path="/plans/new" element={<GridPlanCreate />} />
          <Route path="/plans/:id" element={<GridPlanDetail />} />
          <Route path="/positions" element={<Positions />} />
          <Route path="/held-plans" element={<HeldPlans />} />
          <Route path="/backtest" element={<Backtest />} />
          <Route path="/daily" element={<DailyOps />} />
          <Route path="/reflection" element={<Reflection />} />
          <Route path="/emergency" element={<Emergency />} />
          <Route path="/glossary" element={<Glossary />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </Suspense>
    </Layout>
  )
}
