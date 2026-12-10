import { connection } from "next/server";
import { getState } from "../lib/demo";
import Dashboard from "./dashboard";

export default async function Home() {
  await connection();
  return <Dashboard initialState={getState()} />;
}
