// Single power-of-two tile shared by sky, tarmac and sand. RGBA channels:
// aggregate, broad variations, wind ridges and fine speckles. No network IO.
let tile;
function grain(T){
  if(tile)return tile;
  const size=256, pixels=new Uint8Array(size*size*4);
  let seed=7919;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  const weights=[.39,.27,.18,.11,.05];
  const grids=[4,8,16,32,64].map(n=>Float32Array.from({length:n*n},random));
  function noise(grid,x,y){
    const n=Math.sqrt(grid.length),u=x*n/size,v=y*n/size;
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
    const row=k=>grid[k*n+i]*(1-a)+grid[k*n+(i+1)%n]*a;
    return row(j)*(1-b)+row((j+1)%n)*b;
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=4*(y*size+x),fine=random();
    const broad=grids.reduce((sum,g,j)=>sum+noise(g,x,y)*weights[j],0);
    pixels[i]=255*(fine*.68+noise(grids[4],x,y)*.32);
    pixels[i+1]=255*broad;
    pixels[i+2]=128+114*Math.sin((y*20+x*3)*Math.PI*2/size+9*broad);
    pixels[i+3]=fine>.96?255:0;
  }
  tile=new T.DataTexture(pixels,size,size);
  tile.wrapS=tile.wrapT=T.RepeatWrapping;
  tile.minFilter=T.LinearMipMapLinearFilter;tile.magFilter=T.LinearFilter;
  tile.generateMipmaps=true;tile.needsUpdate=true;
  return tile;
}

// One shared atmosphere per scene. Components are in linear RGB.
export function atmosphere(T){
  const high=new T.Color(),low=new T.Color(),sun=new T.Vector3(.38,.19,-1).normalize();
  const uniforms={high:{value:high},low:{value:low},sun:{value:sun},night:{value:0},grainMap:{value:grain(T)}};
  const sky=new T.Mesh(new T.SphereGeometry(315,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:`varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v; uniform vec3 high,low,sun;uniform float night;uniform sampler2D grainMap;
    void main(){
      vec3 n=normalize(v);
      float a=smoothstep(-.07,.57,n.y);
      vec3 col=mix(low,high,sqrt(a));
      vec2 uv=n.xz/(max(n.y,.01)+.08)*vec2(.14,.095);
      float cloud=texture2D(grainMap,uv).g*.72+texture2D(grainMap,uv*3.6).g*.28;
      float veil=smoothstep(.48,.67,cloud)*smoothstep(.015,.2,n.y);
      col=mix(col,mix(vec3(1.,.95,.88),vec3(.13,.09,.24),night),veil*.75);
      float d=length(n-sun);
      col+=mix(vec3(1.,.59,.23),vec3(.36,.46,.8),night)*(.54*exp(-5.*d)+1.45*exp(-26.*d));
      col=mix(col,vec3(1.,.98,.89),1.-smoothstep(.041,.044,d));
      vec2 ridge=vec2(atan(n.x,-n.z)*.95493,.32);
      float hills=texture2D(grainMap,ridge).g*.17+texture2D(grainMap,ridge*3.).g*.048-.067;
      col=mix(col,low*.48+high*.14,(1.-smoothstep(hills-.003,hills,n.y))*.48);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
  }));
  // Draw the sky behind opaque geometry; hardware can reject covered pixels.
  sky.renderOrder=10;
  function update(track,palette,dark){
    const night=dark||track%8===1||track%8===7;
    uniforms.night.value=Number(night);
    low.setHex(dark?0x974686:palette[2]);high.setHex(dark?0x151338:palette[3]);
    if(!night)high.multiplyScalar(.72);
  }
  return {high,low,sun,sky,update};
}

export function surfaceMaterial(T,theme,series,coast=false){
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  if(coast)mat.defines={COAST:1};
  const uniforms={grainMap:{value:grain(T)},tier:{value:1},flow:{value:0},neon:{value:Number(series!=='formula'&&series!=='kart'&&(theme===1||theme===7))}};
  mat.userData.quality=(level,time)=>{
    uniforms.tier.value=level;
    uniforms.flow.value=time||0;
  };
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    const vars=`varying vec3 vSurface;varying float vDistance;\n`;
    shader.vertexShader=vars+'attribute vec3 roadCoord;\n'+shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
      vSurface=roadCoord;
      if(roadCoord.z<.5)vSurface.xy=position.xz+position.y*vec2(.42,1.);
      vDistance=length(cameraPosition-position);
      if(roadCoord.z<.5){
        float facing=dot(normal,vec3(.35,.22,-.91));
        float sky=abs(normal.y);
        float sun=max(facing*sign(normal.y),0.);
        vec3 ambient=mix(vec3(.55,.61,.76),vec3(1.,.98,.94),sky);
        vColor.rgb*=ambient+vec3(.52,.39,.22)*(sky<.1?abs(facing):sun);
      }
    `);
    shader.fragmentShader=vars+`uniform sampler2D grainMap;uniform float tier,neon,flow;\n`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=vSurface.xy;
      float kind=vSurface.z;
      float nearMix=1.-smoothstep(12.,95.,vDistance);
      vec3 base=diffuseColor.rgb;
      if(kind<.5){
        // World-space mottling on stone, verges, concrete and foliage.
        if(tier>.5){
          vec4 grain=texture2D(grainMap,p*.068);
          float stain=texture2D(grainMap,p*.011).g;
          base*=clamp(.93+.9*(stain-.5)+nearMix*(.55*(grain.r-.5)+.8*(grain.g-.5)),.41,1.44);
        }
      }else if(kind<1.5){
        float side=abs(p.x);
        vec4 grit=texture2D(grainMap,p*.19);
        float coarse=texture2D(grainMap,p*vec2(.083,.019)).g;
        float groove=abs(fract((p.x+.14*(coarse-.5))/4.)-.5);
        float wear=1.-smoothstep(.028,.14,abs(groove-.22));
        float seam=1.-smoothstep(.003,.009,abs(fract(p.y*.085+grit.g*.013)-.5));
        float value=.91+.82*(grit.r-.5)+.62*(coarse-.5)-.29*wear-.11*seam+.18*grit.a;
        if(tier>.5)value+=.28*(texture2D(grainMap,p*.48).r-.5);
        base*=mix(.89,value,nearMix)*(1.-.4*smoothstep(4.9,6.5,side));
        base+=vec3(.035,.043,.066)*(1.-nearMix);
        #ifdef COAST
          // Packed microrelief and roughness from the repeating aggregate.
          // Keep highlights out of the distance where texels become subpixel.
          if(tier>.5){
            vec2 slope=(grit.rb-.5)*.24;
            float roughness=clamp(.82-.32*wear+.25*(coarse-.5),.35,1.);
            float glint=max(0.,.94-abs(p.x*.24+slope.x)-abs(slope.y));
            base+=vec3(.099,.084,.068)*glint*(1.-roughness)*nearMix;
          }
        #endif
        // Darker shoulder and soft guardrail occlusion, aligned with the road.
        float border=1.-smoothstep(0.,1.65,6.6-side);
        base*=1.-.55*border;
        if(neon>.5){
          vec3 tint=mix(vec3(.01,.45,1.),vec3(1.,.008,.38),smoothstep(-.3,.3,p.x));
          float band=smoothstep(.21,.74,coarse)*(.45+grit.r);
          base+=tint*band*(.026+.28*smoothstep(2.,6.,side));
        }
      }else if(kind>1.5&&kind<2.5){
        vec4 sand=texture2D(grainMap,p*vec2(.16,.085));
        float rut=abs(fract((abs(p.x)+sand.g*.21)*.56)-.5);
        base*=1.+nearMix*(.39*(sand.r-.5)+.32*(sand.g-.5)+.09*(sand.b-.5)-.26*smoothstep(.38,.49,rut));
      }else if(kind>2.5&&kind<3.5){
        vec4 wave=texture2D(grainMap,p*vec2(.022,.05)+vec2(.022,.006)*flow);
        base=mix(vec3(.003,.17,.29),vec3(.05,.65,.64),wave.g)+vec3(.48,.8,.93)*smoothstep(.78,.96,wave.b)*wave.r;
      }else if(kind>3.5&&kind<4.5){
        vec4 sand=texture2D(grainMap,p*.12);
        base*=1.+nearMix*(.20*(sand.b-.5)+.23*(sand.r-.5)+.45*(sand.g-.5));
      }else if(kind>4.5){
        vec2 window=fract(p*vec2(.48,.32));
        float lamp=texture2D(grainMap,(floor(p*vec2(.48,.32))+.5)/256.).r;
        vec2 glass=smoothstep(vec2(.19,.24),vec2(.23,.31),window)*(1.-smoothstep(vec2(.84,.81),vec2(.89,.87),window));
        base+=mix(vec3(.12,.62,1.),vec3(1.,.55,.22),step(.72,lamp))*glass.x*glass.y*step(.51,lamp)*(1.-smoothstep(50.,165.,vDistance))*.68;
      }
      diffuseColor.rgb=base;
    `);
  };
  return mat;
}

export function duneMaterial(T){
  const mat=new T.MeshBasicMaterial({vertexColors:true});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.grainMap={value:grain(T)};
    shader.vertexShader='varying vec2 sandUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      sandUV=(modelMatrix*vec4(position,1.)).xz*.135;`);
    shader.fragmentShader='uniform sampler2D grainMap;varying vec2 sandUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec4 g=texture2D(grainMap,sandUV);
      diffuseColor.rgb*=.97+.23*(g.r-.5)+.31*(g.b-.5)+.43*(g.g-.5);
      diffuseColor.rgb+=vec3(.085,.036,.011)*smoothstep(.66,.95,g.b);`);
  };
  return mat;
}

export function contactShadow(T,model){
  const kart=model===19;
  const shadow=new T.Mesh(new T.PlaneGeometry(kart?2.7:3.9,kart?4.3:6.7),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{lift:{value:0}},
    vertexShader:`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float lift;
    void main(){
      vec2 p=abs(v);
      float body=1.-smoothstep(.34,.84,max(p.x,p.y)+.12*dot(p,p));
      float tyreAO=1.-smoothstep(.04,.26,length((p-vec2(.43,.46))*vec2(.94,1.32)));
      float contact=1.-smoothstep(.35,1.,length((v+vec2(.18,.16))*vec2(.97,.83)));
      gl_FragColor=vec4(.009,.012,.033,min(.88,.52*body+.44*tyreAO+.36*contact)/(1.+lift));
      #include <colorspace_fragment>
    }`
  }));
  shadow.geometry.rotateX(-Math.PI/2);
  return shadow;
}
