import MenuPanel from "./MenuPanel"

const HelpMenu = () => (
  <MenuPanel label="Help" action="OK">
    <p className="mb-3">Press Enter or click the Send button to send a message to the MUD.</p>
    <p>Use the up and down arrow keys to navigate through your message history.</p>
  </MenuPanel>
)

export default HelpMenu
