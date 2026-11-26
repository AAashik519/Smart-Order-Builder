
const BreakfastHero = () => {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-[#FFF0E3]">
      <div className="grid items-center gap-6 p-7 md:grid-cols-[1.3fr_0.7fr] md:p-12">
        <div className="relative z-10">
          <span className="inline-flex rounded-full bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-brand">
            Your meal, your choice
          </span>

          <h1 className="mt-5 max-w-xl text-4xl font-extrabold leading-tight tracking-tight text-gray-900 md:text-5xl">
            Build your perfect{" "}
            <span className="text-brand">breakfast.</span>
          </h1>

          <p className="mt-4 max-w-lg text-sm leading-7 text-gray-600 md:text-base">
            Choose your favourites, customize your meal, and enjoy a
            breakfast made just the way you like it.
          </p>

          <a
            href="#menu"
            className="mt-7 inline-flex rounded-xl bg-brand px-6 py-3 font-semibold text-white shadow-md shadow-orange-200 transition hover:-translate-y-0.5 hover:bg-brand-dark"
          >
            Start building →
          </a>
        </div>

        {/* Hero illustration */}
        <div className="hidden justify-center md:flex">
          <div className="flex h-56 w-56 items-center justify-center rounded-full bg-white text-8xl shadow-xl shadow-orange-100">
            🍳
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-orange-200/30 blur-3xl" />
    </section>
  );
};

export default BreakfastHero;
