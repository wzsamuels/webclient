import { ReactNode, useRef } from "react"

// A panel that drops down from the header. A modal <dialog> handles focus and
// closing with Escape, and a form with method="dialog" closes it on submit.
const MenuPanel = ({ label, action, onAction, children }: {
  label: string, action: string, onAction?: () => void, children: ReactNode
}) => {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button className="hover:underline" onClick={() => dialog.current?.showModal()}>{label}</button>
      <dialog
        ref={dialog}
        aria-label={label}
        // The form covers the whole panel, so a click on the dialog itself is outside it
        onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}
        className="border border-text dark:border-darkText fixed top-8 left-2 w-80 max-w-full bg-background dark:bg-darkBackground text-text dark:text-darkText shadow-xl backdrop:bg-transparent"
      >
        <form method="dialog" onSubmit={onAction} className="p-3">
          {children}
          <div className="my-4 flex justify-center">
            <button className="px-4 py-1 border border-text rounded hover:bg-darkBackground hover:text-darkText dark:hover:bg-background hover:dark:text-text">{action}</button>
          </div>
        </form>
      </dialog>
    </>
  )
}

export default MenuPanel
