import { useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Menu, X } from "lucide-react";

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);
  return <header className="border-b border-border bg-background/95" onKeyDown={event => {
    if (event.key === "Escape" && open) { close(); toggle.current?.focus(); }
  }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 min-h-20 flex flex-wrap justify-between gap-x-4 gap-y-3 items-center">
      <Link className="flex shrink-0 items-center gap-2 sm:gap-3 font-black tracking-tight text-lg sm:text-xl" to="/" aria-label="Seattle Fives home" onClick={close}>
        <span className="rounded-lg p-1 sm:p-2"><img src="/seattle_fives_logo.png" alt="" width={42} height={42} className="object-contain" /></span>
        <span>SEATTLE<span className="text-primary">FIVES</span></span>
      </Link>
      <button ref={toggle} type="button" className="md:hidden inline-flex items-center justify-center min-h-11 min-w-11 rounded-lg border border-border bg-secondary text-foreground hover:bg-primary/10" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} aria-controls="main-navigation" onClick={() => setOpen(value => !value)}>
        {open ? <X aria-hidden="true" size={24} /> : <Menu aria-hidden="true" size={24} />}
      </button>
      <nav id="main-navigation" aria-label="Main navigation" className={`${open ? "flex" : "hidden"} w-full flex-col gap-2 border-t border-border pt-3 md:flex md:w-auto md:flex-row md:items-center md:border-0 md:pt-0 lg:gap-3`}>
        {[{ to: "/", label: "Leagues & Tournaments", end: true }, { to: "/rules", label: "Rules" }, { to: "/draft", label: "Draft Central" }].map(link => <NavLink key={link.to} to={link.to} end={link.end} onClick={close} className={({ isActive }) => `rounded-lg border px-4 py-3 text-base lg:text-lg font-bold transition-colors ${isActive ? "border-primary/30 bg-primary/10 text-primary" : "border-transparent text-foreground hover:border-border hover:bg-secondary"}`}>{link.label}</NavLink>)}
      </nav>
    </div>
  </header>;
}
