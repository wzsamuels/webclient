import { Settings } from "../types";
import { Dispatch, useState } from 'react';
import MenuPanel from './MenuPanel';
import { fonts, fontStyle, isMonospaced } from '../fonts';

const fontGroups = [
  { name: 'Monospaced', fonts: fonts.filter(isMonospaced) },
  { name: 'Proportional', fonts: fonts.filter(font => !isMonospaced(font)) },
];

export default function SettingsMenu({settings, setSettings} : {settings: Settings, setSettings: Dispatch<Settings>}) {
  const [theme, setTheme] = useState<string>(settings.theme)
  const [colorChannels, setColorChannels] = useState(settings.colorChannels)
  const [font, setFont] = useState(settings.font)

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
        {fontGroups.map(group => (
          <fieldset key={group.name}>
            <legend>{group.name} fonts:</legend>
            {group.fonts.map(option => (
              <label key={option.family} className="flex justify-between items-center h-7 pl-4 cursor-pointer hover:text-amber-600" style={fontStyle(option)}>
                {option.label}
                <input type="radio" name="font" value={option.family} checked={font === option.family} onChange={() => setFont(option.family)}/>
              </label>
            ))}
          </fieldset>
        ))}
      </div>
    </MenuPanel>
  )
}
