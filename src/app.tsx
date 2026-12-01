import { Icon, Toast, go, route } from "./ui";
import { booting, cloud, session } from "./store";
import { Dashboard } from "./screens/Dashboard";
import { Guests } from "./screens/Guests";
import { EventDetail, Events } from "./screens/Events";
import { Bookings } from "./screens/Bookings";
import { Stay } from "./screens/Stay";
import { Settings } from "./screens/Settings";
import { Login } from "./screens/Login";

const TABS: [string, string, string][] = [["/", "Home", "home"], ["/guests", "Guests", "people"], ["/events", "Events", "event"], ["/bookings", "Bookings", "card"], ["/stay", "Stay", "bed"], ["/settings", "Settings", "gear"]];

export function App() {
  if (cloud && booting.value) return null;
  if (cloud && !session.value) return <Login />;
  const seg = route.value.split("/"), tab = "/" + (seg[1] ?? "");
  return (
    <>
      <main>{seg[1] === "events" && seg[2] ? <EventDetail id={seg[2]} /> : tab === "/guests" ? <Guests /> : tab === "/events" ? <Events /> : tab === "/bookings" ? <Bookings /> : tab === "/stay" ? <Stay /> : tab === "/settings" ? <Settings /> : <Dashboard />}</main>
      <nav class="nav" aria-label="Main"><div class="nav-in">
        {TABS.map(([to, label, ic]) => <button key={to} class={tab === to ? "on" : ""} aria-current={tab === to ? "page" : undefined} onClick={() => go(to)}><Icon n={ic} />{label}</button>)}
      </div></nav>
      <Toast />
    </>
  );
}
