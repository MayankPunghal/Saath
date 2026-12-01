import { render } from "preact";
import "./styles.css";
import { App } from "./app";
import { init } from "./store";
import { applyTheme, getTheme } from "./ui";

applyTheme(getTheme());
init();
render(<App />, document.getElementById("app")!);
