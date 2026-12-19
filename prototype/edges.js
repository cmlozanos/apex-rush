// Directional contrast filter. Reuse one colour target only on the two upper tiers.
export function edges(T,renderer){
  const scene=new T.Scene(),camera=new T.Camera();
  const uniforms={compact:{value:false},image:{value:null},pixel:{value:new T.Vector2()}};
  const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`uniform bool compact;uniform sampler2D image;uniform vec2 pixel;varying vec2 v;
      float light(vec3 c){return dot(c,vec3(.299,.587,.114));}
      void main(){
        vec3 c=texture2D(image,v).rgb;
        vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
        vec3 east=texture2D(image,v+dx).rgb,west=texture2D(image,v-dx).rgb;
        vec3 north=texture2D(image,v+dy).rgb,south=texture2D(image,v-dy).rgb;
        float x=light(east)-light(west),y=light(north)-light(south);
        vec2 tangent=vec2(-y,x)*pixel*.9/max(.01,max(abs(x),abs(y)));
        // High reuses the four neighbours rather than fetching two more taps.
        vec3 filtered=compact ? .5*mix(east+west,north+south,abs(x)/max(.001,abs(x)+abs(y)))
          : .5*(texture2D(image,v+tangent).rgb+texture2D(image,v-tangent).rgb);
        // Soft shoulder for bright paint and signs, with no extra texture pass.
        vec3 result=mix(c,filtered,.68*smoothstep(.05,.22,length(vec2(x,y))));
        result+=max(filtered-vec3(.65),vec3(0.))*.15;
        gl_FragColor=vec4(result,1.);
        #include <colorspace_fragment>
      }`});
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
  let target;
  return (world,view,level)=>{
    if(level<2){
      if(target){target.dispose();target=null;uniforms.image.value=null;}
      renderer.render(world,view);return;
    }
    uniforms.compact.value=level===2;
    const {width,height}=renderer.domElement;
    if(!target)target=new T.WebGLRenderTarget(width,height);
    target.setSize(width,height);
    uniforms.pixel.value.set(1/width,1/height);uniforms.image.value=target.texture;
    renderer.setRenderTarget(target);renderer.render(world,view);
    renderer.setRenderTarget(null);renderer.render(scene,camera);
  };
}
