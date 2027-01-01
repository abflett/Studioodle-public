/** Watercolor treatment for the Home sheet only. Work in display pixels on the cached preview. */
export function IllustrationFilter({ id }: { id: string }) {
  return <svg aria-hidden="true" style={{ position: 'absolute', width: 0, height: 0 }}>
    <defs>
      <filter id={id} colorInterpolationFilters="sRGB">
        {/* Let the outlines wander slightly, then pool pigment along their edges. */}
        <feTurbulence type="fractalNoise" baseFrequency=".042 .075" numOctaves="3" seed="8" result="flow" />
        <feDisplacementMap in="SourceGraphic" in2="flow" xChannelSelector="R" yChannelSelector="G" scale="1.6" result="ink" />
        <feGaussianBlur in="ink" stdDeviation="1.8" edgeMode="duplicate" result="bleed" />
        <feComposite in="ink" in2="bleed" operator="arithmetic" k1=".42" k2=".52" k3=".13" k4="-.07" result="paint" />

        {/* Vary pigment by color * (1 - color), leaving white paper and black ink alone.
            Bias by .25 while blending so negative variations survive clipping. */}
        <feColorMatrix in="paint" values="-1 0 0 0 1  0 -1 0 0 1  0 0 -1 0 1  0 0 0 0 1" result="inverse" />
        <feBlend in="paint" in2="inverse" mode="multiply" result="midtone" />
        <feColorMatrix in="flow" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 1" result="wash" />
        <feComposite in="midtone" in2="wash" operator="arithmetic" k1="1.25" k2="-.625" k4=".25" result="density" />
        <feComposite in="density" in2="paint" operator="arithmetic" k2="1" k3="1" k4="-.25" />
        <feColorMatrix values=".91 0 0 0 .095  0 .91 0 0 .061  0 0 .86 0 .049  0 0 0 1 0" />
      </filter>
    </defs>
  </svg>;
}
