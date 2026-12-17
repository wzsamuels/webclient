import { Settings } from "../types";
import { Dispatch, useState } from 'react';
import MenuPanel from './MenuPanel';

const fonts = [
  "Anonymous Pro",
  "Azeret Mono Variable",
  "DejaVu Mono",
  "Red Hat Mono Variable",  
  "Roboto Mono Variable",  
  "Sixtyfour",
  "VT323"
]

export default function SettingsMenu({settings, setSettings} : {settings: Settings, setSettings: Dispatch<Settings>}) {
  const [theme, setTheme] = useState<string>(settings.theme)
  const [colorChannels, setColorChannels] = useState(settings.colorChannels)
  const [font, setFont] = useState(fonts[fonts.findIndex(font => font === settings.font)])

  const handleThemeChange = (event: React.ChangeEvent<HTMLInputElement>) => { 
    setTheme(event.target.value);
  }

  const handleColorChannelsChange = (event: React.ChangeEvent<HTMLInputElement>) => { 
    setColorChannels(event.target.checked);
  }

  const handleApply = () => {
    setSettings({...settings, theme, colorChannels, font});
    localStorage.setItem("theme", theme);
    localStorage.setItem("color", String(colorChannels))
    localStorage.setItem("font", font)
  }

  return (
    <MenuPanel label="Settings" action="Apply" onAction={handleApply}>
      <div className="grid gap-3">
        <div className="flex justify-between">
          <div>Theme:</div>
          <div>
            <label className="mx-2" htmlFor="theme-light">Light</label>
            <input type="radio" id="theme-light" value="light" name="theme" checked={theme === "light"} onChange={handleThemeChange}/>
            <label className="mx-2" htmlFor="theme-dark">Dark</label>
            <input type="radio" id="theme-dark" value="dark" name="theme" checked={theme === "dark"} onChange={handleThemeChange}/>
          </div>
        </div>
        <div className="flex justify-between">
          <label htmlFor="color-channels">Color Channels:</label>
          <input type="checkbox" id="color-channels" checked={colorChannels} onChange={handleColorChannelsChange}/>
        </div>
        <fieldset>
          <legend>Font:</legend>
          {fonts.map(name => (
            <label key={name} className="flex justify-between py-1 pl-4 cursor-pointer hover:text-amber-600" style={{fontFamily: name}}>
              {name.replace(" Variable", "")}
              <input type="radio" name="font" value={name} checked={font === name} onChange={() => setFont(name)}/>
            </label>
          ))}
        </fieldset>
      </div>
    </MenuPanel>
  )
}
