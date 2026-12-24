import "@fontsource-variable/fraunces";
import "@fontsource-variable/inter";
import "@fontsource-variable/inter/wght-italic.css";
import "./styles.css";
import { mountApp } from "./mount";

const root = document.getElementById("root");
if (!root) throw new Error("Elemento #root não encontrado em index.html");

mountApp(root);
