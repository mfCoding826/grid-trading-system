import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import EtfList from './pages/EtfList'
import GridPlanCreate from './pages/GridPlanCreate'
import GridPlanDetail from './pages/GridPlanDetail'
import Positions from './pages/Positions'
import Backtest from './pages/Backtest'
import DailyOps from './pages/DailyOps'
import Reflection from './pages/Reflection'
import Emergency from './pages/Emergency'
import Glossary from './pages/Glossary'
import Settings from './pages/Settings'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/etfs" element={<EtfList />} />
        <Route path="/plans/new" element={<GridPlanCreate />} />
        <Route path="/plans/:id" element={<GridPlanDetail />} />
        <Route path="/positions" element={<Positions />} />
        <Route path="/backtest" element={<Backtest />} />
        <Route path="/daily" element={<DailyOps />} />
        <Route path="/reflection" element={<Reflection />} />
        <Route path="/emergency" element={<Emergency />} />
        <Route path="/glossary" element={<Glossary />} />
        <Route path="/settings" element={<Settings />} />
      </Routes>
    </Layout>
  )
}
