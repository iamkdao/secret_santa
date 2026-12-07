import { Link } from "react-router"


export function HomePage() {
    return (
        <>
            <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">
                Secret MF Santa
            </h1>
            <p className="mx-auto mt-4 max-w-xs leading-relaxed text-stone-600 dark:text-stone-300">
                Draw a name, make a wishlist, and keep the surprise until gift day.
            </p>
            <Link
                className="mt-6 inline-block font-medium text-emerald-700 underline underline-offset-4 dark:text-emerald-400"
                to="/draw"
            >
                Go to draw
            </Link>
            <Link
                className="ml-4 inline-block font-medium text-emerald-700 underline underline-offset-4 dark:text-emerald-400"
                to="/socials"
            >
                Socials
            </Link>
            <Link
                className="ml-4 inline-block font-medium text-emerald-700 underline underline-offset-4 dark:text-emerald-400"
                to="/login"
            >
                Log in
            </Link>
        </>
    )
}
