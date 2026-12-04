import { provideHttpClient, withFetch } from '@angular/common/http'
import { provideBrowserGlobalErrorListeners } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import { provideRouter } from '@angular/router'
import { App } from './app'

// Zoneless and OnPush are the Angular 22 defaults, so neither is configured here.
bootstrapApplication(App, {
  providers: [provideBrowserGlobalErrorListeners(), provideHttpClient(withFetch()), provideRouter([])],
}).catch((error) => console.error(error))
