import { Icon, Toast, go, route } from "./ui";
import { Dashboard } from "./screens/Dashboard";
import { Guests } from "./screens/Guests";
import { EventDetail, Events } from "./screens/Events";
import { Bookings } from "./screens/Bookings";
import { Stay } from "./screens/Stay";

const TABS: [string, string, string][] = [["/", "Home", "home"], ["/guests", "Guests", "people"], ["/events", "Events", "event"], ["/bookings", "Bookings", "card"], ["/stay", "Stay", "bed"]];

export function App() {
  const p = route.value, seg = p.split("/");
  const tab = "/" + (seg[1] ?? "");
  return (
    <>
      {seg[1] === "events" && seg[2] ? <EventDetail id={seg[2]} /> : tab === "/guests" ? <Guests /> : tab === "/events" ? <Events /> : tab === "/bookings" ? <Bookings /> : tab === "/stay" ? <Stay /> : <Dashboard />}
      <nav class="nav" aria-label="Main"><div class="nav-in">
        {TABS.map(([to, label, ic]) => <button key={to} class={tab === to ? "on" : ""} aria-current={tab === to ? "page" : undefined} onClick={() => go(to)}><span class="ico"><Icon n={ic} /></span>{label}</button>)}
      </div></nav>
      <Toast />
    </>
  );
}
