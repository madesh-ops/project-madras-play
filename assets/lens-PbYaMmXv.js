import{On as e,Ri as t}from"./game-DZhLMy49.js";import{PostProcessing as n}from"./three.webgpu-Dc939GsU.js";import{pass as r,screenUV as i,uniform as a,wgslFn as o}from"./three.tsl-Be7Q6n41.js";var s=o(`
fn madrasLens(image: texture_2d<f32>, linearClamp: sampler, uv: vec2f, depth: f32,
              prevClip: mat4x4f, optics: vec4f, policy: vec4f, enabled: vec4f) -> vec4f {
  let size = vec2f(textureDimensions(image));
  let px = 1.0 / size;
  let axis = uv * 2.0 - 1.0;
  let radius = dot(axis, axis);
  let unit = clamp(size.y / 900.0, 0.65, 1.65);
  let center = textureSampleLevel(image, linearClamp, uv, 0.0).rgb;


  // Signed defocus from perspective depth. Preserve the player and a broad
  // band around the focal plane, especially while driving and in first person.
  let invZ = mix(1.0 / optics.x, 1.0 / optics.y, depth);
  let coc = smoothstep(0.40, 1.05, abs(1.0-optics.z*invZ)) * policy.y;
  let spread = coc * unit * mix(vec2f(1.65),vec2f(1.28, 2.12),enabled.w);

  // Reproject a visible world point into last frame. Limit exposure during
  // sharp turns and mask the focused subject at screen centre.
  let last = prevClip * vec4f(axis.x,-axis.y,depth,1.0);
  let delta = (last.xy / max(last.w,0.001) - vec2f(axis.x,-axis.y)) * vec2f(0.5,-0.5) * size;
  let motion = delta * min(optics.w, 5.0*unit / max(length(delta),0.001))
    * smoothstep(0.04,0.55,radius+coc*0.3);
  let shift = axis * radius * vec2f(0.48,0.26) * unit * enabled.y;
  var sum = center;
  var weight = 1.0;
  // Paired aperture samples form a vertical oval. Weight bright samples
  // before tone mapping so defocused lights retain their colour.
  if (policy.x > 1.5 && (coc > 0.03 || dot(motion,motion)>0.08)) {
    let ring = array<vec2f,6>(vec2f(1,0),vec2f(-1,0),vec2f(-0.5,-0.866),
        vec2f(0.5,0.866),vec2f(-0.5,0.866),vec2f(0.5,-0.866));
    for(var i=0; i<6; i++){
      let offset = ring[i] * spread + motion * (f32(i)-2.5)/2.5;
      let tap = textureSampleLevel(image, linearClamp, uv+offset*px,0.0).rgb;
      let w = 1.0 + enabled.x * coc * clamp(max(tap.r,max(tap.g,tap.b))-0.8,0.0,2.0);
      sum += tap*w;
      weight += w;
    }
  }
  let base = sum/weight;
  // The two edge samples double as a small aperture in economy mode.
  let reach = select(spread*vec2f(0.42,0.65)+motion*0.55,vec2f(0.0),policy.x>1.5);
  let a = textureSampleLevel(image,linearClamp,uv+(shift+reach)*px,0.0).rgb;
  let b = textureSampleLevel(image,linearClamp,uv-(shift+reach)*px,0.0).rgb;
  var rgb = base + (vec3f(a.r,center.g,b.b)-center)*0.68/weight;
  if (policy.x < 1.5) {
    let w = 1.0 + enabled.x*coc*clamp(max(a.g,b.g)-0.8,0.0,1.0);
    rgb = mix(rgb,(center+(a+b)*w)/(1.0+2.0*w),0.72);
  }

  // Anamorphic blue streaks on highlights only. The aperture squeeze above
  // supplies the lens shape without cropping the view or distorting the HUD.
  if (policy.x > 1.5 && enabled.w > 0.5) {
    let streak = vec2f(6.0*unit*px.x,0.0);
    let left = textureSampleLevel(image,linearClamp,uv-streak,0.0).rgb;
    let right = textureSampleLevel(image,linearClamp,uv+streak,0.0).rgb;
    rgb += min(max(left-vec3f(1.2),vec3f(0.0))+max(right-vec3f(1.2),vec3f(0.0)),vec3f(3.0))*vec3f(0.018,0.034,0.052);
  }
  let noise = fract(52.982 * fract(dot(floor(uv*size),vec2f(0.06711056,0.00583715))+policy.z))-0.5;
  return vec4f(max(rgb + noise*(rgb+0.035)*0.038*enabled.z,vec3f(0.0)),1.0);
}`),c=class{camera;opts;post;previous=new e;reprojection=a(new e);optics=a(new t);policy=a(new t);enabled=a(new t);valid=!1;slow=0;fast=0;limit=2;seed=0;constructor(e,t,a,o){this.camera=a,this.opts=o;let c=r(t,a),l=c.getTextureNode();this.post=new n(e,s({image:l,linearClamp:l,uv:i,depth:c.getTextureNode(`depth`),prevClip:this.reprojection,optics:this.optics,policy:this.policy,enabled:this.enabled}))}reset(){this.valid=!1}androidLimit=2;get tier(){let e=this.opts;return e.lens===`Off`||!(e.dof||e.motionBlur||e.aberration||e.grain||e.anamorphic)?0:e.lens===`Auto`?Math.min(this.androidLimit,this.limit,e.quality<2?1:2):e.lens===`Light`?1:2}budget(e){this.slow=e<52?this.slow+1:0,this.fast=e>58?this.fast+1:0,(this.slow>=2||this.fast>=6)&&(this.limit=this.slow?Math.max(0,this.tier-1):Math.min(2,this.limit+1),this.slow=this.fast=0)}render(e,t,n){let r=this.camera;r.updateMatrixWorld(),this.reprojection.value.copy(this.previous).multiply(r.matrixWorld).multiply(r.projectionMatrixInverse),this.previous.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse);let i=this.opts,a=i.motionBlur&&this.valid&&e<.065?Math.min(.32,.004/e):0;this.valid=!0,this.enabled.value.set(+i.bokeh,+i.aberration,+i.grain,+i.anamorphic),this.seed=(this.seed+.618034)%1,this.optics.value.set(r.near,r.far,n?12:Math.max(1.5,t),a),this.policy.value.set(this.tier,i.dof?n?.25:.88:0,this.seed,0),this.post.render()}};export{c as Lens};