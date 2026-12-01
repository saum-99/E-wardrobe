import { BrowserRouter, Route, Routes } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary'
import HealthBanner from './components/HealthBanner'
import Nav from './components/Nav'
import AddItem from './pages/AddItem'
import BuyCheck from './pages/BuyCheck'
import EditItem from './pages/EditItem'
import Outfits from './pages/Outfits'
import SavedOutfits from './pages/SavedOutfits'
import Wardrobe from './pages/Wardrobe'

export default function App() {
  return (
    <BrowserRouter>
      <Nav />
      <HealthBanner />
      <ErrorBoundary>
        <Routes>
          <Route path="/" element={<Wardrobe />} />
          <Route path="/add" element={<AddItem />} />
          <Route path="/outfits" element={<Outfits />} />
          <Route path="/saved" element={<SavedOutfits />} />
          <Route path="/buy-check" element={<BuyCheck />} />
          <Route path="/edit/:id" element={<EditItem />} />
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  )
}
