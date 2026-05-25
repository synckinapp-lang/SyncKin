import React, { createContext, useCallback, useContext, useState } from "react";
import { CreateSheet } from "@/src/components/CreateSheet";

const Ctx = createContext<{ open: () => void; close: () => void } | null>(null);

export function CreateSheetProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const open = useCallback(() => setVisible(true), []);
  const close = useCallback(() => setVisible(false), []);
  return (
    <Ctx.Provider value={{ open, close }}>
      {children}
      <CreateSheet visible={visible} onClose={close} />
    </Ctx.Provider>
  );
}

export function useCreateSheet() {
  const c = useContext(Ctx);
  return c || { open: () => {}, close: () => {} };
}
