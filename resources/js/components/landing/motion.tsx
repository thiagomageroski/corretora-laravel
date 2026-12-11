import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

function prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * True once the element has scrolled into view. Stays true, so content never
 * disappears again while reading.
 */
function useInView<T extends Element>(margin = '0px 0px -12% 0px') {
    const ref = useRef<T>(null);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const element = ref.current;

        if (!element || visible) return;

        if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
            setVisible(true);

            return;
        }

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry?.isIntersecting) {
                    setVisible(true);
                    observer.disconnect();
                }
            },
            { rootMargin: margin },
        );
        observer.observe(element);

        return () => observer.disconnect();
    }, [margin, visible]);

    return { ref, visible };
}

/**
 * Brings its content in when it reaches the screen, once. "rise" fades and
 * lifts (text); "drop" lands with a little weight (cards and panels).
 */
export function Reveal({ children, delay = 0, className = '', as: Tag = 'div', variant = 'rise' }: { children: ReactNode; delay?: number; className?: string; as?: 'div' | 'li' | 'section'; variant?: 'rise' | 'drop' }) {
    const { ref, visible } = useInView<HTMLDivElement>();
    const style = { '--reveal-delay': `${delay}ms` } as CSSProperties;

    return (
        <Tag ref={ref as never} data-visible={visible} data-variant={variant} style={style} className={`reveal ${className}`}>
            {children}
        </Tag>
    );
}

/**
 * A number that rolls into place digit by digit, like a mechanical counter:
 * the leading digits settle first and the last one a moment later. Separators
 * and symbols stay still. Screen readers get the plain value.
 */
export function Odometer({ value, className = '' }: { value: string; className?: string }) {
    const { ref, visible } = useInView<HTMLSpanElement>('0px 0px -20% 0px');
    const digits = [...value].filter((char) => /\d/.test(char)).length;
    let digitIndex = 0;

    return (
        <span ref={ref} className={`odometer ${className}`} data-visible={visible} aria-label={value} role="img">
            {[...value].map((char, index) => {
                if (!/\d/.test(char)) {
                    return (
                        <span key={index} className="odometer-static" aria-hidden="true">
                            {char}
                        </span>
                    );
                }

                const position = digitIndex++;
                // Each column spins through two full turns before landing, so every digit visibly travels.
                const target = 20 + Number(char);
                const style = {
                    '--odometer-target': target,
                    '--odometer-delay': `${position * 70}ms`,
                    '--odometer-duration': `${1300 + (position / Math.max(1, digits - 1)) * 700}ms`,
                } as CSSProperties;

                return (
                    <span key={index} className="odometer-digit" aria-hidden="true">
                        <span className="odometer-strip" style={style}>
                            {Array.from({ length: 30 }, (_, step) => (
                                <span key={step}>{step % 10}</span>
                            ))}
                        </span>
                    </span>
                );
            })}
        </span>
    );
}

/**
 * Counts up to a number the first time it is seen.
 */
export function CountUp({ value, duration = 1400, className = '' }: { value: number; duration?: number; className?: string }) {
    const { ref, visible } = useInView<HTMLSpanElement>();
    const [shown, setShown] = useState(0);

    useEffect(() => {
        if (!visible) return;

        if (prefersReducedMotion()) {
            setShown(value);

            return;
        }

        let frame = 0;
        const start = performance.now();
        const step = (now: number) => {
            const progress = Math.min(1, (now - start) / duration);
            setShown(Math.round(value * (1 - Math.pow(1 - progress, 3))));

            if (progress < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);

        return () => cancelAnimationFrame(frame);
    }, [visible, value, duration]);

    return (
        <span ref={ref} className={className}>
            {shown.toLocaleString('pt-BR')}
        </span>
    );
}
