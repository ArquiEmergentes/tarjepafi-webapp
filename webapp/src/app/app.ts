import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConnectionBanner } from './shared/presentation/components/connection-banner/connection-banner';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ConnectionBanner],
  // El aviso de conexión se carga aparte para no inflar el bundle inicial.
  template: `
    <router-outlet />
    @defer (on idle) {
      <tp-connection-banner />
    }
  `,
})
export class App {}
