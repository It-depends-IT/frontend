import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

import {
  createTurnstileController,
  TurnstileController,
  TurnstileError,
} from '../services/turnstile';

export type TurnstileHandle = {
  requestToken: () => Promise<string>;
};

export type TurnstileFieldProps = {
  siteKey?: string;
};

export const TurnstileField = forwardRef<TurnstileHandle, TurnstileFieldProps>(
  function TurnstileField({ siteKey }, ref) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const controllerRef = useRef<TurnstileController | null>(null);

    useEffect(() => {
      const element = containerRef.current;
      if (!element) {
        return;
      }

      const controller = createTurnstileController(element, siteKey ? { siteKey } : undefined);
      controllerRef.current = controller;

      return () => {
        controller.dispose();
        if (controllerRef.current === controller) {
          controllerRef.current = null;
        }
      };
    }, [siteKey]);

    useImperativeHandle(
      ref,
      () => ({
        requestToken: () => {
          const controller = controllerRef.current;
          if (!controller) {
            return Promise.reject(
              new TurnstileError(
                'De beveiligingscontrole is nog niet geladen. Probeer het opnieuw.',
              ),
            );
          }
          return controller.requestToken();
        },
      }),
      [],
    );

    return <div ref={containerRef} data-testid="turnstile-widget" className="turnstile-widget" />;
  },
);
