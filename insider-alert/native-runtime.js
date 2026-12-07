import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";

const saveKey = "insider-alert-save-v1";
const isNative = Capacitor.isNativePlatform();

window.insiderAlertNative = {
  isNative,

  async getSave() {
    const result = await Preferences.get({ key: saveKey });
    return result.value;
  },

  async setSave(value) {
    await Preferences.set({ key: saveKey, value });
  },

  async initialize(hooks) {
    if (!isNative) return;

    try {
      await App.addListener("backButton", async () => {
        if (!hooks.handleBackButton()) return;
        try {
          await App.exitApp();
        } catch (error) {
          console.error("Unable to exit the native application.", error);
        }
      });
    } catch (error) {
      console.error("Unable to register Android Back handling.", error);
    }

    try {
      await App.addListener("appStateChange", state => {
        void hooks.handleAppState(state.isActive).catch(error => {
          console.error("Unable to handle the application state change.", error);
        });
      });
    } catch (error) {
      console.error("Unable to register application lifecycle handling.", error);
    }

    try {
      await StatusBar.setStyle({ style: Style.Light });
      await StatusBar.hide();
    } catch (error) {
      console.error("Unable to configure the native status bar.", error);
    }

    try {
      await SplashScreen.hide();
    } catch (error) {
      console.error("Unable to hide the native splash screen.", error);
    }
  }
};
