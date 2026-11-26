
import { Link, NavLink } from "react-router-dom";

const Header = () => {
  return (
    <header className="sticky top-0 z-50 border-b border-gray-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between px-5 lg:px-10">
        <Link to="/" className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-2xl">
            🍳
          </div>

          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-gray-900">
              Smart<span className="text-brand">Canteen</span>
            </h1>

            <p className="text-[11px] font-medium tracking-wider text-gray-500">
              FRESH FOOD, SMART CHOICES
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `text-sm font-semibold transition ${
                isActive
                  ? "text-brand"
                  : "text-gray-600 hover:text-brand"
              }`
            }
          >
            Build Your Breakfast
          </NavLink>

          <NavLink
            to="/orders"
            className={({ isActive }) =>
              `text-sm font-semibold transition ${
                isActive
                  ? "text-brand"
                  : "text-gray-600 hover:text-brand"
              }`
            }
          >
            Order History
          </NavLink>

          <Link
            to="/#how-it-works"
            className="text-sm font-medium text-gray-500 transition hover:text-brand"
          >
            How it works
          </Link>
        </nav>

        <Link
          to="/#order-summary"
          className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
        >
          View order →
        </Link>
      </div>
    </header>
  );
};

export default Header;
