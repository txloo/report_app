import { createContext, useContext, useState, useEffect } from "react";
import { collection, query, orderBy, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";

const UpdateInfoContext = createContext({ updates: [], loading: true });

export function UpdateInfoProvider({ children }) {
  const [updates, setUpdates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, "update_info"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      setUpdates(snap.docs.map((d) => ({ uuid: d.id, ...d.data() })));
      setLoading(false);
    });
    return unsub;
  }, []);

  return (
    <UpdateInfoContext.Provider value={{ updates, loading }}>
      {children}
    </UpdateInfoContext.Provider>
  );
}

export function useUpdateInfo() {
  return useContext(UpdateInfoContext);
}
