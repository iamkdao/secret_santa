import { Gift } from "lucide-react"
import { BrowserRouter, Outlet, Route, Routes } from "react-router"
import { DrawPage } from "./draw/DrawPage"
import { WishListPage } from "./wishlist/WishListPage"
import { HomePage } from "./home/HomePage"
import { SocialsPage } from "./socials/SocialsPage"
import { LoginPage } from "./login/LoginPage"
import { RegisterPage } from "./register/RegisterPage"

function CardLayout() {
  return (
    <main className="grid min-h-svh place-items-center bg-stone-50 p-6 text-center text-stone-950 dark:bg-stone-950 dark:text-stone-50">
      <div className="w-full max-w-lg rounded-3xl border border-stone-200 bg-white px-6 py-14 sm:px-12 dark:border-stone-800 dark:bg-stone-900">
        <Gift aria-hidden="true" className="mx-auto mb-6 size-10 text-emerald-700 dark:text-emerald-400" strokeWidth={1.5} />
        <Outlet />
      </div>
    </main>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route element={<CardLayout />}>
          <Route index element={<HomePage />} />
          <Route path="*" element={<HomePage />} />
          <Route path="/draw" element={<DrawPage />} />
          <Route path="/wishlist" element={<WishListPage />} />
          <Route path="/socials" element={<SocialsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
